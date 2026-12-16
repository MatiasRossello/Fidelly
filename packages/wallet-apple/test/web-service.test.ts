import { randomBytes, randomUUID } from "node:crypto";
import {
  businessIdSchema,
  cardIdSchema,
  type ApplePassRecord,
  type ApplePassRegistry,
  type CardId,
  type PassContent,
} from "@fidelly/domain";
import { describe, expect, it } from "vitest";
import {
  hashAuthToken,
  issuePass,
  latestPass,
  passAuthToken,
  registerDevice,
  SharpStripRenderer,
  unregisterDevice,
  updatedSerials,
  type AppleWebServiceDeps,
} from "../src";
import { aView, selfSignedCertificates } from "./support";

const PASS_TYPE = "pass.ar.fidelly.test";
const certificates = selfSignedCertificates();

class InMemoryRegistry implements ApplePassRegistry {
  readonly passes = new Map<string, ApplePassRecord>();
  readonly registrations = new Map<string, { serial: string; pushToken: string }>();
  readonly removed = new Map<CardId, Date>();

  findBySerial(serial: string) {
    return Promise.resolve(this.passes.get(serial) ?? null);
  }
  ensure(pass: Omit<ApplePassRecord, "updatedAt" | "voided">) {
    const existing = [...this.passes.values()].find((record) => record.cardId === pass.cardId);
    if (existing) return Promise.resolve(existing);
    const record = { ...pass, updatedAt: new Date("2026-12-15T12:00:00Z"), voided: false };
    this.passes.set(pass.serialNumber, record);
    return Promise.resolve(record);
  }
  register(registration: {
    deviceLibraryId: string;
    serialNumber: string;
    pushToken: string;
  }): Promise<"created" | "updated"> {
    const key = `${registration.deviceLibraryId}/${registration.serialNumber}`;
    const outcome = this.registrations.has(key) ? "updated" : "created";
    this.registrations.set(key, {
      serial: registration.serialNumber,
      pushToken: registration.pushToken,
    });
    return Promise.resolve(outcome);
  }
  unregister(deviceLibraryId: string, serialNumber: string) {
    this.registrations.delete(`${deviceLibraryId}/${serialNumber}`);
    const remaining = [...this.registrations.values()].filter((r) => r.serial === serialNumber);
    return Promise.resolve({ remaining: remaining.length });
  }
  markRemovedFromWallet(cardId: CardId, at: Date) {
    this.removed.set(cardId, at);
    return Promise.resolve();
  }
  serialsUpdatedSince(deviceLibraryId: string, since: Date | null) {
    const serials = [...this.registrations.entries()]
      .filter(([key]) => key.startsWith(`${deviceLibraryId}/`))
      .map(([, value]) => this.passes.get(value.serial))
      .filter((record): record is ApplePassRecord => record !== undefined)
      .filter((record) => since === null || record.updatedAt > since);
    const lastUpdated = serials.reduce<Date | null>(
      (latest, record) =>
        latest === null || record.updatedAt > latest ? record.updatedAt : latest,
      null,
    );
    return Promise.resolve({ serialNumbers: serials.map((r) => r.serialNumber), lastUpdated });
  }
  pushTokens(serialNumber: string) {
    return Promise.resolve(
      [...this.registrations.values()]
        .filter((r) => r.serial === serialNumber)
        .map((r) => r.pushToken),
    );
  }
}

function setup(options: { signing?: boolean } = {}) {
  const registry = new InMemoryRegistry();
  const view = aView();
  const content: PassContent = { ...view };
  const businessId = businessIdSchema.parse(randomUUID());
  const deps: AppleWebServiceDeps = {
    config: {
      passTypeIdentifier: PASS_TYPE,
      teamIdentifier: "ABCDE12345",
      webServiceURL: "https://fidelly.test",
      authSecret: randomBytes(32).toString("hex"),
      certificates: options.signing === false ? null : certificates,
    },
    registry,
    passes: { load: (cardId) => Promise.resolve(cardId === view.card.id ? content : null) },
    renderer: new SharpStripRenderer(),
    clock: { now: () => new Date("2026-12-15T15:00:00Z") },
    tokens: { random: (bytes) => randomBytes(bytes).toString("base64url") },
    logo: () => Promise.resolve(null),
  };
  return { deps, registry, cardId: view.card.id, businessId };
}

async function issued(context: ReturnType<typeof setup>) {
  const reply = await issuePass(context.deps, {
    cardId: context.cardId,
    businessId: context.businessId,
  });
  expect(reply.status).toBe(200);
  const [record] = [...context.registry.passes.values()];
  if (!record) throw new Error("no pass");
  const authorization = `ApplePass ${passAuthToken(context.deps.config.authSecret, record.serialNumber)}`;
  return { record, authorization };
}

describe("Apple web service v1 (CLAUDE.md §4.4)", () => {
  it("issues the pass once per card, storing only the token hash", async () => {
    const context = setup();
    const { record } = await issued(context);
    expect(record.serialNumber).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const token = passAuthToken(context.deps.config.authSecret, record.serialNumber);
    expect(Buffer.from(record.authTokenHash).equals(Buffer.from(hashAuthToken(token)))).toBe(true);
    await issuePass(context.deps, { cardId: context.cardId, businessId: context.businessId });
    expect(context.registry.passes.size).toBe(1);
  });

  it("registers a device: 201 the first time, 200 after; 401 with a wrong or missing token", async () => {
    const context = setup();
    const { record, authorization } = await issued(context);
    const request = {
      deviceLibraryId: "device-1",
      passTypeIdentifier: PASS_TYPE,
      serialNumber: record.serialNumber,
      pushToken: "push-1",
      authorization,
    };
    expect(await registerDevice(context.deps, request)).toEqual({ status: 201 });
    expect(await registerDevice(context.deps, request)).toEqual({ status: 200 });
    const forged = `ApplePass ${passAuthToken("other-secret", record.serialNumber)}`;
    expect(await registerDevice(context.deps, { ...request, authorization: forged })).toEqual({
      status: 401,
    });
    expect(await registerDevice(context.deps, { ...request, authorization: null })).toEqual({
      status: 401,
    });
    expect(
      await registerDevice(context.deps, { ...request, serialNumber: "x".repeat(32) }),
    ).toEqual({ status: 401 });
    expect(
      await registerDevice(context.deps, { ...request, passTypeIdentifier: "pass.other" }),
    ).toEqual({ status: 404 });
    expect(await context.registry.pushTokens(record.serialNumber)).toEqual(["push-1"]);
  });

  it("lists serials updated since the tag, and 204 when nothing changed", async () => {
    const context = setup();
    const { record, authorization } = await issued(context);
    await registerDevice(context.deps, {
      deviceLibraryId: "device-1",
      passTypeIdentifier: PASS_TYPE,
      serialNumber: record.serialNumber,
      pushToken: "push-1",
      authorization,
    });
    const all = await updatedSerials(context.deps, {
      deviceLibraryId: "device-1",
      passTypeIdentifier: PASS_TYPE,
      passesUpdatedSince: null,
    });
    const tag = String(record.updatedAt.getTime());
    expect(all).toEqual({
      status: 200,
      json: { serialNumbers: [record.serialNumber], lastUpdated: tag },
    });
    const since = await updatedSerials(context.deps, {
      deviceLibraryId: "device-1",
      passTypeIdentifier: PASS_TYPE,
      passesUpdatedSince: tag,
    });
    expect(since).toEqual({ status: 204 });
  });

  it("serves the signed pass: 200 with Last-Modified, 304 when not modified, 401 otherwise", async () => {
    const context = setup();
    const { record, authorization } = await issued(context);
    const request = {
      passTypeIdentifier: PASS_TYPE,
      serialNumber: record.serialNumber,
      authorization,
      ifModifiedSince: null,
    };
    const fresh = await latestPass(context.deps, request);
    expect(fresh.status).toBe(200);
    if (!("pkpass" in fresh)) throw new Error("expected a pass");
    expect(fresh.pkpass.subarray(0, 2).toString("latin1")).toBe("PK");
    expect(fresh.lastModified).toEqual(record.updatedAt);
    const notModified = await latestPass(context.deps, {
      ...request,
      ifModifiedSince: new Date(record.updatedAt.getTime() + 500),
    });
    expect(notModified).toEqual({ status: 304 });
    const older = await latestPass(context.deps, {
      ...request,
      ifModifiedSince: new Date(record.updatedAt.getTime() - 60_000),
    });
    expect(older.status).toBe(200);
    expect(await latestPass(context.deps, { ...request, authorization: "ApplePass nope" })).toEqual(
      { status: 401 },
    );
  });

  it("marks the card removed when the last device unregisters (iOS 'tarjetas borradas')", async () => {
    const context = setup();
    const { record, authorization } = await issued(context);
    const base = {
      passTypeIdentifier: PASS_TYPE,
      serialNumber: record.serialNumber,
      authorization,
    };
    for (const device of ["device-1", "device-2"]) {
      await registerDevice(context.deps, { ...base, deviceLibraryId: device, pushToken: device });
    }
    await unregisterDevice(context.deps, { ...base, deviceLibraryId: "device-1" });
    expect(context.registry.removed.size).toBe(0);
    expect(await unregisterDevice(context.deps, { ...base, deviceLibraryId: "device-2" })).toEqual({
      status: 200,
    });
    expect(context.registry.removed.get(cardIdSchema.parse(context.cardId))).toEqual(
      new Date("2026-12-15T15:00:00Z"),
    );
  });

  it("answers 503 for passes while the certificate is missing (feature flag off)", async () => {
    const context = setup({ signing: false });
    expect(
      await issuePass(context.deps, { cardId: context.cardId, businessId: context.businessId }),
    ).toEqual({ status: 503 });
    expect(context.registry.passes.size).toBe(0);
  });
});
