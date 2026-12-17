import { beforeEach, describe, expect, it } from "vitest";
import {
  changeBusinessLogo,
  updateBirthdayBenefit,
  updateBusinessSettings,
  type Business,
} from "../src";
import { aBusiness, pngOf } from "./support/fixtures";
import { InMemoryBusinessRepository } from "./support/in-memory-business-repository";
import { InMemoryAssetStorage, sequentialIds } from "./support/in-memory-repositories";

const settings = {
  name: "  Café Norte ",
  defaultLocale: "en",
  brandPrimary: "#1a1525",
  brandSecondary: "#FFE08A",
  contact: {
    email: "hola@cafenorte.com.ar",
    phone: "+54 11 4444-5555",
    website: "",
    instagram: "@cafenorte",
  },
};

describe("updateBusinessSettings", () => {
  let businesses: InMemoryBusinessRepository;
  let business: Business;

  beforeEach(() => {
    businesses = new InMemoryBusinessRepository();
    business = aBusiness();
    businesses.add(business);
  });

  it("saves normalised settings and returns before/after", async () => {
    const result = await updateBusinessSettings(
      { businesses },
      { businessId: business.id, settings },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.before.name).toBe("Café La Esquina");
    expect(result.value.after).toMatchObject({
      name: "Café Norte",
      defaultLocale: "en",
      brandPrimary: "#1A1525",
      contact: { website: null, instagram: "@cafenorte" },
    });
    expect(businesses.writes).toEqual([`settings:${business.id}`]);
  });

  it.each([
    ["a name too short", { ...settings, name: "x" }],
    ["an http website", { ...settings, contact: { ...settings.contact, website: "http://x.com" } }],
    ["a bad colour", { ...settings, brandPrimary: "violet" }],
    ["a bad email", { ...settings, contact: { ...settings.contact, email: "nope" } }],
  ])("rejects %s without writing", async (_case, invalid) => {
    const result = await updateBusinessSettings(
      { businesses },
      { businessId: business.id, settings: invalid },
    );
    expect(result).toEqual({ ok: false, error: { code: "invalid_settings" } });
    expect(businesses.writes).toEqual([]);
  });

  it("does not write when nothing changed", async () => {
    const same = {
      ...settings,
      name: business.name,
      defaultLocale: "es",
      brandPrimary: business.brandPrimary,
      contact: { email: "", phone: "", website: "", instagram: "" },
    };
    const result = await updateBusinessSettings(
      { businesses },
      { businessId: business.id, settings: same },
    );
    expect(result.ok).toBe(true);
    expect(businesses.writes).toEqual([]);
  });

  it("returns business_not_found for a business it cannot see", async () => {
    const result = await updateBusinessSettings(
      { businesses },
      { businessId: aBusiness().id, settings },
    );
    expect(result).toEqual({ ok: false, error: { code: "business_not_found" } });
  });
});

describe("changeBusinessLogo", () => {
  let businesses: InMemoryBusinessRepository;
  let assets: InMemoryAssetStorage;
  let business: Business;

  beforeEach(() => {
    businesses = new InMemoryBusinessRepository();
    assets = new InMemoryAssetStorage();
    business = aBusiness();
    businesses.add(business);
  });

  it("stores the PNG under the business folder with a fresh name", async () => {
    const result = await changeBusinessLogo(
      { businesses, assets, ids: sequentialIds() },
      { businessId: business.id, data: pngOf(200, 200) },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.after.logoPath).toBe(
      `${business.id}/logo-00000000-0000-4000-8000-000000000001.png`,
    );
    expect([...assets.files.keys()]).toEqual([result.value.after.logoPath]);
  });

  it("rejects a non-PNG without uploading", async () => {
    const result = await changeBusinessLogo(
      { businesses, assets, ids: sequentialIds() },
      { businessId: business.id, data: new TextEncoder().encode("<svg/>") },
    );
    expect(result).toEqual({ ok: false, error: { code: "image_not_png" } });
    expect(assets.files.size).toBe(0);
  });

  it("does not touch the business when the upload fails", async () => {
    assets.failUploads = true;
    const result = await changeBusinessLogo(
      { businesses, assets, ids: sequentialIds() },
      { businessId: business.id, data: pngOf(10, 10) },
    );
    expect(result).toEqual({ ok: false, error: { code: "upload_failed" } });
    expect(businesses.writes).toEqual([]);
  });

  it("removes the logo with data: null", async () => {
    businesses.add({ ...business, logoPath: `${business.id}/logo-old.png` });
    const result = await changeBusinessLogo(
      { businesses, assets, ids: sequentialIds() },
      { businessId: business.id, data: null },
    );
    expect(result.ok && result.value.after.logoPath).toBeNull();
    expect(businesses.writes).toEqual([`logo:${business.id}:none`]);
  });
});

describe("updateBirthdayBenefit", () => {
  let businesses: InMemoryBusinessRepository;
  let business: Business;

  beforeEach(() => {
    businesses = new InMemoryBusinessRepository();
    business = aBusiness();
    businesses.add(business);
  });

  it("saves the business-wide benefit and returns before/after", async () => {
    const birthday = { enabled: true, text: "  50 % off en tu cumple ", validDays: 10 };
    const result = await updateBirthdayBenefit(
      { businesses },
      { businessId: business.id, birthday },
    );
    expect(result).toEqual({
      ok: true,
      value: {
        before: { enabled: false, text: "", validDays: 7 },
        after: { enabled: true, text: "50 % off en tu cumple", validDays: 10 },
      },
    });
    expect(businesses.writes).toEqual([`birthday:${business.id}`]);
  });

  it("writes nothing when nothing changed", async () => {
    const result = await updateBirthdayBenefit(
      { businesses },
      { businessId: business.id, birthday: business.birthday },
    );
    expect(result.ok).toBe(true);
    expect(businesses.writes).toEqual([]);
  });

  it.each([
    ["on without text", { enabled: true, text: " ", validDays: 7 }],
    ["0 days", { enabled: true, text: "Un postre", validDays: 0 }],
    ["61 days", { enabled: true, text: "Un postre", validDays: 61 }],
    ["a text over 120 characters", { enabled: true, text: "x".repeat(121), validDays: 7 }],
  ])("rejects %s", async (_case, birthday) => {
    const result = await updateBirthdayBenefit(
      { businesses },
      { businessId: business.id, birthday },
    );
    expect(result).toEqual({ ok: false, error: { code: "invalid_birthday" } });
    expect(businesses.writes).toEqual([]);
  });
});
