import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  hexColorSchema,
  programDetailsSchema,
  programIdSchema,
  publicTokenSchema,
  type PassView,
} from "@fidelly/domain";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  applePassToken,
  authTokenMatches,
  buildPassJson,
  hashAuthToken,
  manifestOf,
  passAuthToken,
  passFiles,
  passJsonSchema,
  SharpStripRenderer,
  signPass,
  stripSvg,
  type PassIdentity,
} from "../src";

// Generated per run: no literal that looks like a key (gitleaks).
const SECRET = randomBytes(32).toString("hex");
const SERIAL = "s".repeat(24);
const SERIAL_A = "a".repeat(20);
const SERIAL_B = "b".repeat(20);
const identity: PassIdentity = {
  passTypeIdentifier: "pass.ar.fidelly.test",
  teamIdentifier: "ABCDE12345",
  serialNumber: SERIAL,
  authenticationToken: passAuthToken(SECRET, SERIAL),
  webServiceURL: "https://fidelly.test",
};

function aView(overrides: Partial<PassView> = {}): PassView {
  return {
    card: {
      id: cardIdSchema.parse(randomUUID()),
      publicToken: publicTokenSchema.parse("b".repeat(43)),
      stamps: 7,
      cycle: 1,
      status: "in_progress",
    },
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
        birthday: { enabled: false, text: "", validDays: 7 },
        minMinutesBetweenStamps: 10,
        terms: "Válido en la sucursal.",
      }),
      id: programIdSchema.parse(randomUUID()),
      businessId: businessIdSchema.parse(randomUUID()),
      branchId: branchIdSchema.parse(randomUUID()),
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
    images: {
      logoUrl: "https://assets.fidelly.test/logo.png",
      progressUrl: "https://x.test/s.png",
    },
    ...overrides,
  };
}

const strip = {
  stamps: 7,
  stampsRequired: 10,
  backgroundColor: hexColorSchema.parse("#603BC2"),
  foregroundColor: hexColorSchema.parse("#FFFFFF"),
};

describe("authentication token (CLAUDE.md §4.4)", () => {
  it("is derived per serial and secret, so the pass can be rebuilt without storing it", () => {
    const token = passAuthToken(SECRET, SERIAL_A);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(passAuthToken(SECRET, SERIAL_A)).toBe(token);
    expect(passAuthToken(SECRET, SERIAL_B)).not.toBe(token);
    expect(passAuthToken(`${SECRET}x`, SERIAL_A)).not.toBe(token);
  });

  it("matches only against its own hash", () => {
    const token = passAuthToken(SECRET, SERIAL_A);
    const stored = hashAuthToken(token);
    expect(authTokenMatches(token, stored)).toBe(true);
    expect(authTokenMatches(passAuthToken(SECRET, SERIAL_B), stored)).toBe(false);
    expect(authTokenMatches(token, new Uint8Array(32))).toBe(false);
    expect(authTokenMatches(token, new Uint8Array(3))).toBe(false);
  });

  it.each([
    ["ApplePass abcdefghijklmnop0123", "abcdefghijklmnop0123"],
    ["Bearer abcdefghijklmnop0123", null],
    ["ApplePass short", null],
    ["ApplePass abcdefghijklmnop0123 extra", null],
    [null, null],
  ])("reads the Authorization header %s", (header, expected) => {
    expect(applePassToken(header)).toBe(expected);
  });
});

describe("pass.json of a store card", () => {
  it("carries identity, brand colours, progress with change message and the public token", () => {
    const view = aView();
    const pass = buildPassJson(view, identity);
    expect(passJsonSchema.parse(pass)).toEqual(pass);
    expect(pass).toMatchObject({
      formatVersion: 1,
      passTypeIdentifier: "pass.ar.fidelly.test",
      serialNumber: SERIAL,
      webServiceURL: "https://fidelly.test",
      organizationName: "Café La Esquina",
      backgroundColor: "rgb(96, 59, 194)",
      foregroundColor: "rgb(255, 255, 255)",
      labelColor: "rgb(255, 224, 138)",
      barcodes: [{ format: "PKBarcodeFormatQR", message: view.card.publicToken }],
      voided: false,
      storeCard: {
        headerFields: [{ key: "stamps", value: "7/10", changeMessage: "Ahora tenés %@ sellos" }],
        auxiliaryFields: [{ key: "holder", value: "Ana Pérez" }],
      },
    });
    expect(JSON.stringify(pass)).not.toContain(view.card.id);
  });

  it("adds the branch location with the proximity text only when enabled and pinned (§2.6)", () => {
    const view = aView();
    expect(buildPassJson(view, identity).locations).toEqual([
      { latitude: -34.6037, longitude: -58.3816, relevantText: "¡Pasá por tu café!" },
    ]);
    const unpinned = aView({ branch: { ...view.branch, location: null } });
    expect(buildPassJson(unpinned, identity).locations).toEqual([]);
    const off = { ...view, program: { ...view.program, proximity: { enabled: false, text: "" } } };
    expect(buildPassJson(off, identity).locations).toEqual([]);
  });

  it("marks a voided card as voided and skips empty terms", () => {
    const view = aView();
    const voided = { ...view, card: { ...view.card, status: "voided" as const } };
    expect(buildPassJson(voided, identity).voided).toBe(true);
    const noTerms = { ...view, program: { ...view.program, terms: "" } };
    expect(buildPassJson(noTerms, identity).storeCard.backFields.map((f) => f.key)).toEqual([
      "branch",
    ]);
  });

  it("refuses a web service without HTTPS or a malformed identity", () => {
    expect(() => buildPassJson(aView(), { ...identity, webServiceURL: "http://x.test" })).toThrow();
    expect(() => buildPassJson(aView(), { ...identity, teamIdentifier: "abc" })).toThrow();
    expect(() => buildPassJson(aView(), { ...identity, serialNumber: "short" })).toThrow();
  });
});

describe("progress strip", () => {
  it("draws one circle per stamp and fills as many as earned", () => {
    const svg = stripSvg(strip);
    expect(svg.match(/<circle/g)).toHaveLength(10);
    expect(svg.match(/fill="#FFE08A"/g)).toHaveLength(7);
    expect(stripSvg({ ...strip, stampsRequired: 30, stamps: 0 }).match(/<circle/g)).toHaveLength(
      30,
    );
  });

  it("renders 375 × 144 points at each density, deterministically", async () => {
    const renderer = new SharpStripRenderer();
    const one = await renderer.render(strip, 1);
    const three = await renderer.render(strip, 3);
    expect(await sharp(one).metadata()).toMatchObject({ format: "png", width: 375, height: 144 });
    expect(await sharp(three).metadata()).toMatchObject({ width: 1125, height: 432 });
    expect(Buffer.from(await renderer.render(strip, 3)).equals(Buffer.from(three))).toBe(true);
  });
});

async function aLogo(): Promise<Uint8Array> {
  return sharp({ create: { width: 400, height: 200, channels: 4, background: "#FFE08A" } })
    .png()
    .toBuffer();
}

describe("pass files and manifest", () => {
  it("includes pass.json, icon, logo and strip at @1x/@2x/@3x, hashed in the manifest", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: await aLogo(),
      strip,
      renderer: new SharpStripRenderer(),
    });
    expect(Object.keys(files).sort()).toEqual(
      [
        "icon.png",
        "icon@2x.png",
        "icon@3x.png",
        "logo.png",
        "logo@2x.png",
        "logo@3x.png",
        "pass.json",
        "strip.png",
        "strip@2x.png",
        "strip@3x.png",
      ].sort(),
    );
    expect(await sharp(files["icon@3x.png"]).metadata()).toMatchObject({ width: 87, height: 87 });
    expect(await sharp(files["logo.png"]).metadata()).toMatchObject({ width: 100, height: 50 });
    const manifest = manifestOf(files);
    expect(manifest["pass.json"]).toBe(
      createHash("sha1")
        .update(files["pass.json"] ?? new Uint8Array())
        .digest("hex"),
    );
    expect(Object.keys(manifest)).toHaveLength(10);
  });

  it("still has an icon without a business logo", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: null,
      strip,
      renderer: new SharpStripRenderer(),
    });
    expect(files["icon.png"]).toBeDefined();
    expect(files["logo.png"]).toBeUndefined();
  });
});

describe("signing (feature flag on)", () => {
  // A self-signed stand-in for the Pass Type ID certificate and Apple's WWDR intermediate.
  let directory = "";
  let certificates = { wwdr: "", signerCert: "", signerKey: "", signerKeyPassphrase: "" };

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), "fidelly-pass-"));
    const key = join(directory, "key.pem");
    const cert = join(directory, "cert.pem");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-passout",
        "pass:fidelly-test",
        "-keyout",
        key,
        "-out",
        cert,
        "-days",
        "1",
        "-subj",
        "/CN=Fidelly Test Pass",
      ],
      { stdio: "ignore" },
    );
    const pem = readFileSync(cert, "utf8");
    certificates = {
      wwdr: pem,
      signerCert: pem,
      signerKey: readFileSync(key, "utf8"),
      signerKeyPassphrase: "fidelly-test",
    };
  });

  afterAll(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it("produces a .pkpass archive with manifest and signature", async () => {
    const files = await passFiles({
      passJson: buildPassJson(aView(), identity),
      logo: null,
      strip,
      renderer: new SharpStripRenderer(),
    });
    const archive = signPass(files, certificates);
    expect(archive.subarray(0, 2).toString("latin1")).toBe("PK");
    const names = archive.toString("latin1");
    for (const name of ["pass.json", "manifest.json", "signature", "strip@3x.png"]) {
      expect(names).toContain(name);
    }
  });
});
