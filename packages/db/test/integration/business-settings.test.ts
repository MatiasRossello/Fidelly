import { randomUUID } from "node:crypto";
import { businessIdSchema, updateBirthdayBenefit, updateBusinessSettings } from "@fidelly/domain";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withRls } from "../../src/client";
import { DrizzleBusinessRepository } from "../../src/repositories/business-repository";
import { ownerWithBusiness, type TestOwner } from "./helpers";

const request = { ip: null, userAgent: null };
const settings = {
  name: "Panadería A2",
  defaultLocale: "en",
  brandPrimary: "#241D32",
  brandSecondary: "#FFE08A",
  contact: {
    email: "hola@panaderia.com.ar",
    phone: "+54 11 4444-5555",
    website: "https://panaderia.com.ar",
    instagram: "@panaderia",
  },
};

describe("business settings against the real database, under RLS", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let ownerA: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let ownerB: TestOwner;

  const asOwner = <T>(owner: TestOwner, work: (repo: DrizzleBusinessRepository) => Promise<T>) =>
    withRls(database, owner.claims, (tx) => work(new DrizzleBusinessRepository(tx, request)));

  beforeAll(async () => {
    ownerA = await ownerWithBusiness("Panadería A");
    ownerB = await ownerWithBusiness("Panadería B");
  });

  it("saves every setting and reads it back", async () => {
    const result = await asOwner(ownerA, (businesses) =>
      updateBusinessSettings({ businesses }, { businessId: ownerA.business.id, settings }),
    );
    expect(result.ok).toBe(true);
    const reloaded = await asOwner(ownerA, (businesses) => businesses.findById(ownerA.business.id));
    expect(reloaded).toMatchObject({ ...settings, logoPath: null });
  });

  it("another owner cannot see nor change it", async () => {
    const result = await asOwner(ownerB, (businesses) =>
      updateBusinessSettings({ businesses }, { businessId: ownerA.business.id, settings }),
    );
    expect(result).toEqual({ ok: false, error: { code: "business_not_found" } });
    await expect(
      asOwner(ownerB, (businesses) => businesses.setLogo(ownerA.business.id, null)),
    ).rejects.toThrow();
  });

  it("saves the business-wide birthday benefit; another owner cannot", async () => {
    const birthday = { enabled: true, text: "50 % off en tu cumple", validDays: 10 };
    const saved = await asOwner(ownerA, (businesses) =>
      updateBirthdayBenefit({ businesses }, { businessId: ownerA.business.id, birthday }),
    );
    expect(saved).toMatchObject({ ok: true, value: { after: birthday } });
    const reloaded = await asOwner(ownerA, (businesses) => businesses.findById(ownerA.business.id));
    expect(reloaded?.birthday).toEqual(birthday);
    const foreign = await asOwner(ownerB, (businesses) =>
      updateBirthdayBenefit({ businesses }, { businessId: ownerA.business.id, birthday }),
    );
    expect(foreign).toEqual({ ok: false, error: { code: "business_not_found" } });
  });

  it("rejects a logo path outside the business folder", async () => {
    await expect(
      asOwner(ownerA, (businesses) =>
        businesses.setLogo(ownerA.business.id, `${randomUUID()}/logo.png`),
      ),
    ).rejects.toThrow();
  });

  it("returns null for an unknown id", async () => {
    const found = await asOwner(ownerA, (businesses) =>
      businesses.findById(businessIdSchema.parse(randomUUID())),
    );
    expect(found).toBeNull();
  });
});
