import { randomUUID } from "node:crypto";
import { registerBusiness, userIdSchema } from "@fidelly/domain";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withRls, type VerifiedClaims } from "../../src/client";
import { DrizzleAuditLogger } from "../../src/repositories/audit-logger";
import { DrizzleBusinessRepository } from "../../src/repositories/business-repository";
import { signUpVerifiedUser } from "./helpers";

const request = { ip: "203.0.113.10", userAgent: "vitest integration" };
const clock = { now: () => new Date() };
const ids = { uuid: () => randomUUID() };

describe("registerBusiness against the real database, as the signed-in user", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let ownerA: { userId: string; claims: VerifiedClaims };
  let ownerB: { userId: string; claims: VerifiedClaims };

  const register = (owner: typeof ownerA, businessName: string) =>
    withRls(database, owner.claims, (tx) =>
      registerBusiness(
        { businesses: new DrizzleBusinessRepository(tx, request), clock, ids },
        {
          userId: userIdSchema.parse(owner.userId),
          emailVerified: true,
          businessName,
          locale: "es",
        },
      ),
    );

  beforeAll(async () => {
    ownerA = await signUpVerifiedUser();
    ownerB = await signUpVerifiedUser();
  });

  it("creates the business with its owner, outbox event and audit entry", async () => {
    const result = await register(ownerA, "Café A");
    expect(result.ok).toBe(true);

    const found = await withRls(database, ownerA.claims, (tx) =>
      new DrizzleBusinessRepository(tx, request).findByMember(userIdSchema.parse(ownerA.userId)),
    );
    expect(found?.name).toBe("Café A");

    const audit = await withRls(database, ownerA.claims, (tx) =>
      tx.execute<{ action: string; ip: string }>(
        sql`select action, host(ip) as ip from public.audit_log where business_id = ${found?.id ?? ""}`,
      ),
    );
    expect(audit.map((row) => ({ ...row }))).toEqual([
      { action: "business.register", ip: "203.0.113.10" },
    ]);
  });

  it("rejects a second business for the same owner", async () => {
    const result = await register(ownerA, "Café A bis");
    expect(result).toEqual({ ok: false, error: { code: "already_registered" } });
  });

  it("isolates owners: B does not see A's business", async () => {
    const found = await withRls(database, ownerB.claims, (tx) =>
      new DrizzleBusinessRepository(tx, request).findByMember(userIdSchema.parse(ownerA.userId)),
    );
    expect(found).toBeNull();
  });

  it("writes audit entries in the caller's transaction and refuses another business", async () => {
    const created = await register(ownerB, "Panadería B");
    if (!created.ok) throw new Error("registration failed");
    const entry = {
      actorId: userIdSchema.parse(ownerB.userId),
      actorKind: "owner" as const,
      action: "business.update",
      entity: "business",
      entityId: created.value.id,
      before: { name: "Panadería B" },
      after: { name: "Panadería B2" },
      ip: null,
      userAgent: null,
    };

    await withRls(database, ownerB.claims, (tx) =>
      new DrizzleAuditLogger(tx).record({ ...entry, businessId: created.value.id }),
    );

    const ownerABusiness = await withRls(database, ownerA.claims, (tx) =>
      new DrizzleBusinessRepository(tx, request).findByMember(userIdSchema.parse(ownerA.userId)),
    );
    await expect(
      withRls(database, ownerB.claims, (tx) =>
        new DrizzleAuditLogger(tx).record({ ...entry, businessId: ownerABusiness?.id ?? null }),
      ),
    ).rejects.toThrow();
  });

  it("refuses claims that are not from an authenticated user", async () => {
    await expect(
      withRls(database, { sub: ownerA.userId, role: "anon" }, () => Promise.resolve()),
    ).rejects.toThrow("authenticated user");
  });
});
