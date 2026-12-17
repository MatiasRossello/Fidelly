import { createVerify, generateKeyPairSync, randomUUID } from "node:crypto";
import {
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  programDetailsSchema,
  programIdSchema,
  publicTokenSchema,
  type PassView,
} from "@fidelly/domain";
import { describe, expect, it } from "vitest";
import {
  GoogleWalletPublisher,
  loyaltyClassOf,
  loyaltyObjectOf,
  parseServiceAccountKey,
  saveToWalletUrl,
  type GoogleWalletConfig,
  type WalletHttp,
} from "../src";

const ISSUER = "3388000000012345678";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

const config: GoogleWalletConfig = {
  issuerId: ISSUER,
  serviceAccount: {
    client_email: "wallet@fidelly-test.iam.gserviceaccount.com",
    private_key: privatePem,
  },
  origins: ["https://fidelly.test"],
};

function aView(overrides: Partial<PassView> = {}): PassView {
  const businessId = businessIdSchema.parse(randomUUID());
  const branchId = branchIdSchema.parse(randomUUID());
  return {
    card: {
      id: cardIdSchema.parse(randomUUID()),
      publicToken: publicTokenSchema.parse("a".repeat(43)),
      stamps: 7,
      cycle: 1,
      status: "in_progress",
    },
    logoPath: null,
    holderName: "Ana Pérez",
    businessName: "Café La Esquina",
    program: {
      ...programDetailsSchema.parse({
        name: "Diez cafés",
        stampsRequired: 10,
        rewardDescription: "Un café gratis",
        design: {
          backgroundColor: "#603BC2",
          foregroundColor: "#FFFFFF",
          labelColor: "#FFE08A",
          stampIcon: "coffee",
        },
        proximity: { enabled: true, text: "¡Pasá por tu café!" },
        milestones: [],
        minMinutesBetweenStamps: 10,
        terms: "",
      }),
      id: programIdSchema.parse(randomUUID()),
      businessId,
      branchId,
      status: "active",
      images: { logoPath: null, coverPath: null },
      createdAt: new Date(),
      activatedAt: new Date(),
      archivedAt: null,
    },
    branch: {
      name: "Centro",
      address: {
        street: "Corrientes",
        number: "1234",
        city: "CABA",
        province: "caba",
        postalCode: "C1043AAZ",
        country: "AR",
      },
      location: { latitude: -34.6037, longitude: -58.3816, confirmedAt: new Date() },
    },
    birthdayBenefit: null,
    message: null,
    images: {
      logoUrl: "https://assets.fidelly.test/logo.png",
      progressUrl: "https://assets.fidelly.test/strip-7.png",
    },
    ...overrides,
  };
}

describe("Google Wallet payloads (CLAUDE.md §4.5)", () => {
  it("builds one class per program with brand, logo and the branch location", () => {
    const view = aView();
    expect(loyaltyClassOf(ISSUER, view)).toEqual({
      id: `${ISSUER}.program-${view.program.id}`,
      issuerName: "Café La Esquina",
      programName: "Diez cafés",
      programLogo: {
        sourceUri: { uri: "https://assets.fidelly.test/logo.png" },
        contentDescription: { defaultValue: { language: "es", value: "Café La Esquina" } },
      },
      hexBackgroundColor: "#603BC2",
      reviewStatus: "UNDER_REVIEW",
      countryCode: "AR",
      merchantLocations: [{ latitude: -34.6037, longitude: -58.3816 }],
    });
  });

  it("leaves the location out without a confirmed pin or with the notice off (§2.6)", () => {
    const view = aView();
    expect(
      loyaltyClassOf(ISSUER, aView({ branch: { ...view.branch, location: null } }))
        .merchantLocations,
    ).toEqual([]);
    const quiet = aView();
    const off = {
      ...quiet,
      program: { ...quiet.program, proximity: { enabled: false, text: "" } },
    };
    expect(loyaltyClassOf(ISSUER, off).merchantLocations).toEqual([]);
  });

  it("builds one object per card: progress 7/10, the public token in the QR, never the id", () => {
    const view = aView();
    const object = loyaltyObjectOf(ISSUER, view);
    expect(object).toMatchObject({
      id: `${ISSUER}.card-${view.card.id}`,
      classId: `${ISSUER}.program-${view.program.id}`,
      state: "ACTIVE",
      accountName: "Ana Pérez",
      loyaltyPoints: { label: "Sellos", balance: { string: "7/10" } },
      barcode: { type: "QR_CODE", value: view.card.publicToken },
      heroImage: { sourceUri: { uri: "https://assets.fidelly.test/strip-7.png" } },
    });
    expect(JSON.stringify(object.barcode)).not.toContain(view.card.id);
    expect(object.textModulesData.map((module) => module.id)).toEqual(["reward", "branch"]);
  });

  it("lists the partial rewards under the final one (ADR 0011)", () => {
    const view = aView();
    const milestones = [
      { stamp: 3, reward: "10 % off" },
      { stamp: 8, reward: "Una medialuna" },
    ];
    const object = loyaltyObjectOf(ISSUER, { ...view, program: { ...view.program, milestones } });
    expect(object.textModulesData.map((module) => module.id)).toEqual([
      "reward",
      "milestones",
      "branch",
    ]);
    expect(object.textModulesData[1]?.body).toBe("Sello 3: 10 % off\nSello 8: Una medialuna");
  });

  it("marks a voided card inactive", () => {
    const view = aView();
    const voided = aView({ card: { ...view.card, status: "voided" } });
    expect(loyaltyObjectOf(ISSUER, voided).state).toBe("INACTIVE");
  });
});

describe("Save to Google Wallet link", () => {
  it("is a JWT signed RS256 by the service account with origins and both passes", () => {
    const view = aView();
    const now = new Date("2026-12-15T15:00:00Z");
    const url = saveToWalletUrl(
      config,
      { loyaltyClass: loyaltyClassOf(ISSUER, view), loyaltyObject: loyaltyObjectOf(ISSUER, view) },
      now,
    );
    expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);
    const [header, claims, signature] = url
      .slice("https://pay.google.com/gp/v/save/".length)
      .split(".");
    const verified = createVerify("RSA-SHA256")
      .update(`${header ?? ""}.${claims ?? ""}`)
      .verify(publicKey, Buffer.from(signature ?? "", "base64url"));
    expect(verified).toBe(true);
    const decoded: unknown = JSON.parse(Buffer.from(claims ?? "", "base64url").toString("utf8"));
    expect(decoded).toMatchObject({
      iss: "wallet@fidelly-test.iam.gserviceaccount.com",
      aud: "google",
      typ: "savetowallet",
      iat: now.getTime() / 1000,
      origins: ["https://fidelly.test"],
      payload: {
        loyaltyClasses: [{ id: `${ISSUER}.program-${view.program.id}` }],
        loyaltyObjects: [{ id: `${ISSUER}.card-${view.card.id}` }],
      },
    });
  });
});

describe("GoogleWalletPublisher: insert, or replace when it exists", () => {
  const httpError = (status: number) =>
    Object.assign(new Error(`HTTP ${String(status)}`), { response: { status } });

  function recorder(answers: Record<string, number>) {
    const calls: string[] = [];
    const http: WalletHttp = {
      request(options) {
        const key = `${options.method} ${options.url.replace(/^.*\/v1\//, "").replace(/\/.*$/, "/:id")}`;
        calls.push(key);
        const status = answers[key] ?? 200;
        return status >= 400
          ? Promise.reject(httpError(status))
          : Promise.resolve({ status, data: {} });
      },
    };
    return { http, calls };
  }

  it("inserts the class and then the object", async () => {
    const { http, calls } = recorder({});
    const result = await new GoogleWalletPublisher(config, http).publish(aView());
    expect(result).toEqual({ ok: true, value: undefined });
    expect(calls).toEqual(["POST loyaltyClass", "POST loyaltyObject"]);
  });

  it("replaces what already exists (409), so publishing twice is harmless", async () => {
    const { http, calls } = recorder({ "POST loyaltyClass": 409, "POST loyaltyObject": 409 });
    const result = await new GoogleWalletPublisher(config, http).publish(aView());
    expect(result.ok).toBe(true);
    expect(calls).toEqual([
      "POST loyaltyClass",
      "PUT loyaltyClass/:id",
      "POST loyaltyObject",
      "PUT loyaltyObject/:id",
    ]);
  });

  it.each([
    [503, "wallet_unavailable"],
    [429, "wallet_unavailable"],
    [400, "wallet_rejected"],
    [403, "wallet_rejected"],
  ])("maps HTTP %i to %s and stops before the object", async (status, code) => {
    const { http, calls } = recorder({ "POST loyaltyClass": status });
    const result = await new GoogleWalletPublisher(config, http).publish(aView());
    expect(result).toEqual({ ok: false, error: { code } });
    expect(calls).toEqual(["POST loyaltyClass"]);
  });

  it("asks Google to notify only when the sync says so", async () => {
    const bodies: unknown[] = [];
    const http: WalletHttp = {
      request(options) {
        bodies.push(options.data);
        return Promise.resolve({ status: 200, data: {} });
      },
    };
    const publisher = new GoogleWalletPublisher(config, http);
    await publisher.publish(aView(), { notify: true });
    await publisher.publish(aView(), { notify: false });
    expect(bodies[1]).toMatchObject({ notifyPreference: "NOTIFY_ON_UPDATE" });
    expect(bodies[0]).not.toHaveProperty("notifyPreference");
    expect(bodies[3]).not.toHaveProperty("notifyPreference");
  });

  it("treats a network failure (no HTTP answer) as worth retrying", async () => {
    const http: WalletHttp = { request: () => Promise.reject(new Error("ECONNRESET")) };
    const result = await new GoogleWalletPublisher(config, http).publish(aView());
    expect(result).toEqual({ ok: false, error: { code: "wallet_unavailable" } });
  });
});

describe("Fase 5: opening hours, birthday and campaign messages", () => {
  it("leaves the class without locations while the branch is closed (CLAUDE.md §2.6)", () => {
    const open = aView();
    const closed = aView({ branch: { ...open.branch, location: null } });
    expect(loyaltyClassOf(ISSUER, open).merchantLocations).toEqual([
      { latitude: -34.6037, longitude: -58.3816 },
    ]);
    expect(loyaltyClassOf(ISSUER, closed).merchantLocations).toEqual([]);
  });

  it("shows the birthday benefit and keeps the latest message on the object", () => {
    const object = loyaltyObjectOf(
      ISSUER,
      aView({
        birthdayBenefit: { text: "Un café de regalo", expiresAt: new Date() },
        message: { id: "c1", body: "2x1 el viernes" },
      }),
    );
    expect(object.textModulesData).toContainEqual({
      id: "birthday",
      header: "¡Feliz cumpleaños!",
      body: "Un café de regalo",
    });
    expect(object.messages).toEqual([
      { id: "campaign-c1", header: "Novedades", body: "2x1 el viernes", messageType: "TEXT" },
    ]);
  });

  function capture() {
    const calls: { method: string; url: string; data: unknown }[] = [];
    const http: WalletHttp = {
      request(options) {
        calls.push({ method: options.method, url: options.url, data: options.data });
        return Promise.resolve({ status: 200, data: {} });
      },
    };
    return { http, calls };
  }
  const message = { id: "c1", body: "2x1 el viernes" };

  it("notifies a campaign through addMessage with TEXT_AND_NOTIFY", async () => {
    const { http, calls } = capture();
    const view = aView({ message });
    const result = await new GoogleWalletPublisher(config, http).publishMessage(view, message, {
      notify: true,
    });
    expect(result.ok).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls[1]?.data).not.toHaveProperty("messages");
    expect(calls[2]?.url).toMatch(/\/loyaltyObject\/.+\/addMessage$/);
    expect(calls[2]?.data).toEqual({
      message: {
        id: "campaign-c1",
        header: "Novedades",
        body: "2x1 el viernes",
        messageType: "TEXT_AND_NOTIFY",
      },
    });
  });

  it("past the limit the message is added as TEXT, without addMessage's notification", async () => {
    const { http, calls } = capture();
    const result = await new GoogleWalletPublisher(config, http).publishMessage(
      aView({ message }),
      message,
      { notify: false },
    );
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.data).toMatchObject({ messages: [{ messageType: "TEXT" }] });
    expect(JSON.stringify(calls)).not.toContain("TEXT_AND_NOTIFY");
  });
});

describe("service account key", () => {
  it("is read from base64 JSON and keeps only the needed fields", () => {
    const json = {
      type: "service_account",
      client_email: "a@b.iam.gserviceaccount.com",
      private_key: privatePem,
    };
    const key = parseServiceAccountKey(Buffer.from(JSON.stringify(json)).toString("base64"));
    expect(key).toEqual({ client_email: "a@b.iam.gserviceaccount.com", private_key: privatePem });
  });

  it("refuses anything that is not a service account key", () => {
    expect(() => parseServiceAccountKey(Buffer.from("{}").toString("base64"))).toThrow();
    expect(() => parseServiceAccountKey("no-es-base64-json")).toThrow();
  });
});
