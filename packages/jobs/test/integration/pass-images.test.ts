import { randomUUID } from "node:crypto";
import {
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  programDetailsSchema,
  programIdSchema,
  publicTokenSchema,
  type PassContent,
} from "@fidelly/domain";
import { placeholderLogo, SharpStripRenderer } from "@fidelly/wallet-apple";
import { describe, expect, inject, it } from "vitest";
import { SupabasePassImageStore } from "../../src/pass-images";

function content(stamps: number, backgroundColor = "#603BC2"): PassContent {
  return {
    card: {
      id: cardIdSchema.parse(randomUUID()),
      publicToken: publicTokenSchema.parse("d".repeat(43)),
      stamps,
      cycle: 1,
      status: "in_progress",
    },
    holderName: "Ana Pérez",
    businessName: "Café Imagen",
    logoPath: null,
    program: {
      ...programDetailsSchema.parse({
        name: "Diez cafés",
        stampsRequired: 10,
        rewardDescription: "Un café gratis",
        design: {
          backgroundColor,
          foregroundColor: "#FFFFFF",
          labelColor: "#FFE08A",
          stampIcon: "coffee",
        },
        proximity: { enabled: false, text: "" },
        birthday: { enabled: false, text: "", validDays: 7 },
        minMinutesBetweenStamps: 10,
        terms: "",
      }),
      id: programId,
      businessId,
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
      location: null,
    },
    birthdayBenefit: null,
    message: null,
  };
}

const businessId = businessIdSchema.parse(randomUUID());
const programId = programIdSchema.parse(randomUUID());

describe("pass images in the real local Storage", () => {
  const { API_URL, SECRET_KEY } = inject("storage");
  const store = new SupabasePassImageStore(
    { url: API_URL, secretKey: SECRET_KEY, bucket: "brand-assets" },
    new SharpStripRenderer(),
    placeholderLogo,
  );

  it("uploads the strip and a placeholder logo once, under the business folder", async () => {
    const urls = await store.urlsFor(content(3));
    expect(urls.progressUrl).toContain(`/brand-assets/${businessId}/passes/${programId}/`);
    expect(urls.progressUrl).toMatch(/strip-3\.png$/);
    for (const url of [urls.progressUrl, urls.logoUrl]) {
      const response = await fetch(url);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
    }
    expect(await store.urlsFor(content(3))).toEqual(urls);
  });

  it("uses a new image per stamp count and a new folder per design", async () => {
    const three = await store.urlsFor(content(3));
    const four = await store.urlsFor(content(4));
    expect(four.progressUrl).not.toBe(three.progressUrl);
    const redesigned = await store.urlsFor(content(3, "#241D32"));
    expect(redesigned.progressUrl).not.toBe(three.progressUrl);
  });

  it("links the business logo when there is one", async () => {
    const withLogo = { ...content(1), logoPath: `${businessId}/logo/logo.png` };
    const urls = await store.urlsFor(withLogo);
    expect(urls.logoUrl).toBe(store.publicUrl(`${businessId}/logo/logo.png`));
  });
});
