import { randomUUID } from "node:crypto";
import {
  businessIdSchema,
  registerBusiness,
  renameBusiness,
  userIdSchema,
  type Business,
} from "@fidelly/domain";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withRls, type VerifiedClaims } from "../../src/client";
import { DrizzleBusinessRepository } from "../../src/repositories/business-repository";
import { signUpVerifiedUser } from "./helpers";

const request = { ip: null, userAgent: null };

describe("renameBusiness against the real database, under RLS", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let ownerA: { userId: string; claims: VerifiedClaims };
  let ownerB: { userId: string; claims: VerifiedClaims };
  let businessA: Business;

  const repository = <T>(
    owner: typeof ownerA,
    work: (repo: DrizzleBusinessRepository) => Promise<T>,
  ) => withRls(database, owner.claims, (tx) => work(new DrizzleBusinessRepository(tx, request)));

  beforeAll(async () => {
    ownerA = await signUpVerifiedUser();
    ownerB = await signUpVerifiedUser();
    for (const [owner, name] of [
      [ownerA, "Panadería A"],
      [ownerB, "Panadería B"],
    ] as const) {
      const result = await repository(owner, (businesses) =>
        registerBusiness(
          { businesses, clock: { now: () => new Date() }, ids: { uuid: () => randomUUID() } },
          {
            userId: userIdSchema.parse(owner.userId),
            emailVerified: true,
            businessName: name,
            locale: "es",
          },
        ),
      );
      if (!result.ok) throw new Error(result.error.code);
      if (owner === ownerA) businessA = result.value;
    }
  });

  it("renames the owner's own business", async () => {
    const result = await repository(ownerA, (businesses) =>
      renameBusiness({ businesses }, { businessId: businessA.id, name: "Panadería A2" }),
    );
    expect(result.ok && result.value.after.name).toBe("Panadería A2");
    const reloaded = await repository(ownerA, (businesses) => businesses.findById(businessA.id));
    expect(reloaded?.name).toBe("Panadería A2");
  });

  it("another owner cannot see nor rename it", async () => {
    const result = await repository(ownerB, (businesses) =>
      renameBusiness({ businesses }, { businessId: businessA.id, name: "Hackeada" }),
    );
    expect(result).toEqual({ ok: false, error: { code: "business_not_found" } });

    // Even calling the repository directly, RLS leaves the row untouched.
    await expect(
      repository(ownerB, (businesses) =>
        businesses.rename(businessA.id, "Hackeada" as Business["name"]),
      ),
    ).rejects.toThrow();
    const reloaded = await repository(ownerA, (businesses) => businesses.findById(businessA.id));
    expect(reloaded?.name).toBe("Panadería A2");
  });

  it("returns null for an unknown id", async () => {
    const found = await repository(ownerA, (businesses) =>
      businesses.findById(businessIdSchema.parse(randomUUID())),
    );
    expect(found).toBeNull();
  });
});
