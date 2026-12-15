import { describe, expect, it } from "vitest";
import {
  branchDetailsSchema,
  businessSettingsSchema,
  contrastRatio,
  hexColorSchema,
  inspectPng,
  meetsAA,
  programDetailsSchema,
} from "../src";
import { branchInput, pngOf, programInput } from "./support/fixtures";

describe("colour contrast (WCAG 2.2)", () => {
  it("computes the extremes and the brand pair", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1);
    expect(meetsAA("#FFFFFF", "#603BC2")).toBe(true);
  });

  it("flags butter yellow text on white", () => {
    expect(meetsAA("#FFE08A", "#FFFFFF")).toBe(false);
  });

  it("normalises hex colours and rejects other formats", () => {
    expect(hexColorSchema.parse(" #603bc2 ")).toBe("#603BC2");
    for (const bad of ["603BC2", "#FFF", "red", "#GGGGGG"]) {
      expect(hexColorSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("inspectPng", () => {
  it("accepts a real PNG and reads its size", () => {
    expect(inspectPng(pngOf(320, 100))).toEqual({
      ok: true,
      value: { width: 320, height: 100, bytes: expect.any(Number) as number },
    });
  });

  it("rejects SVG and JPEG by their bytes", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array<number>(40).fill(0)]);
    expect(inspectPng(svg)).toEqual({ ok: false, error: { code: "image_not_png" } });
    expect(inspectPng(jpeg)).toEqual({ ok: false, error: { code: "image_not_png" } });
  });

  it("rejects files over 1 MB and sides over 2000 px", () => {
    expect(inspectPng(new Uint8Array(1024 * 1024 + 1))).toEqual({
      ok: false,
      error: { code: "image_too_large" },
    });
    expect(inspectPng(pngOf(2001, 10))).toEqual({
      ok: false,
      error: { code: "image_too_big_dimensions" },
    });
  });
});

describe("schemas parse their own output (wrapper and use case both parse)", () => {
  it("business settings, with blank contact fields", () => {
    const once = businessSettingsSchema.parse({
      name: "  Café  ",
      defaultLocale: "es",
      brandPrimary: "#603bc2",
      brandSecondary: "#FFE08A",
      contact: { email: "", phone: " ", website: "", instagram: "" },
    });
    expect(once.contact).toEqual({ email: null, phone: null, website: null, instagram: null });
    expect(businessSettingsSchema.parse(once)).toEqual(once);
  });

  it("branch details, with and without phone", () => {
    const once = branchDetailsSchema.parse({ ...branchInput(), phone: "" });
    expect(once.phone).toBeNull();
    expect(branchDetailsSchema.parse(once)).toEqual(once);
    const withPhone = branchDetailsSchema.parse({ ...branchInput(), phone: "+54 11 4444-5555" });
    expect(branchDetailsSchema.parse(withPhone)).toEqual(withPhone);
  });

  it("program details", () => {
    const once = programDetailsSchema.parse(programInput());
    expect(programDetailsSchema.parse(once)).toEqual(once);
  });
});

describe("contact fields match the database checks", () => {
  const settings = (contact: Record<string, string>) => ({
    name: "Café",
    defaultLocale: "es",
    brandPrimary: "#603BC2",
    brandSecondary: "#FFE08A",
    contact: { email: "", phone: "", website: "", instagram: "", ...contact },
  });

  it("rejects phones longer than 30 characters, the + included", () => {
    expect(
      businessSettingsSchema.safeParse(settings({ phone: `+${"1".repeat(29)}` })).success,
    ).toBe(true);
    expect(
      businessSettingsSchema.safeParse(settings({ phone: `+${"1".repeat(30)}` })).success,
    ).toBe(false);
  });

  it("stores the https scheme in lower case", () => {
    const parsed = businessSettingsSchema.parse(
      settings({ website: "HTTPS://micafe.com.ar/menu" }),
    );
    expect(parsed.contact.website).toBe("https://micafe.com.ar/menu");
  });
});
