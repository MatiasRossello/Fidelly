import { describe, expect, it } from "vitest";
import { contrastRatio, logoStyleFromPixels, programDesignSchema, type LogoPixel } from "../src";

const pixel = (hex: string, a = 255): LogoPixel => ({
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16),
  a,
});
const many = (hex: string, count: number, a = 255) =>
  Array.from({ length: count }, () => pixel(hex, a));

function expectReadable(style: ReturnType<typeof logoStyleFromPixels>) {
  expect(contrastRatio(style.foregroundColor, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(style.labelColor, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(style.foregroundColor, style.gradient.to)).toBeGreaterThanOrEqual(4.5);
  expect(style.gradient.from).toBe(style.backgroundColor);
}

const hueOf = (hex: string) => {
  const { r, g, b } = pixel(hex);
  const max = Math.max(r, g, b);
  return max === r ? "red" : max === g ? "green" : "blue";
};

describe('logoStyleFromPixels (the "Del logo" style, ADR 0014)', () => {
  it("takes a two-colour logo: background from the main colour, gradient to the second", () => {
    // A red logo with a blue detail, on white and with transparent corners.
    const style = logoStyleFromPixels([
      ...many("#D7263D", 600),
      ...many("#1B4F9C", 200),
      ...many("#FFFFFF", 500),
      ...many("#000000", 300, 0),
    ]);
    expectReadable(style);
    expect(hueOf(style.backgroundColor)).toBe("red");
    expect(hueOf(style.gradient.to)).toBe("blue");
    expect(style.foregroundColor).toBe("#FFFFFF");
  });

  it("blends a one-colour logo to a nearby shade", () => {
    const style = logoStyleFromPixels([...many("#2A9D8F", 800), ...many("#FFFFFF", 200)]);
    expectReadable(style);
    expect(style.gradient.to).not.toBe(style.gradient.from);
  });

  it("darkens a light colour until white text reads, or keeps it light with plum text", () => {
    const yellow = logoStyleFromPixels(many("#FFD23F", 500));
    expectReadable(yellow);
    expect(yellow.foregroundColor).toBe("#241D32");
    const sky = logoStyleFromPixels(many("#4FC3F7", 500));
    expectReadable(sky);
  });

  it("falls back to the brand violet for a logo without colour", () => {
    const style = logoStyleFromPixels([...many("#111111", 400), ...many("#FFFFFF", 400)]);
    expect(style.backgroundColor).toBe("#603BC2");
    expectReadable(style);
    expect(logoStyleFromPixels([]).backgroundColor).toBe("#603BC2");
  });

  it("ignores a thin outline of another colour", () => {
    const style = logoStyleFromPixels([...many("#E76F51", 900), ...many("#264653", 30)]);
    expect(hueOf(style.backgroundColor)).toBe("red");
  });

  it("gives a design the program schema accepts", () => {
    const style = logoStyleFromPixels(many("#7B2CBF", 300));
    expect(programDesignSchema.safeParse({ ...style, stampIcon: "coffee" }).success).toBe(true);
  });
});

describe("program design gradient", () => {
  const design = {
    backgroundColor: "#603BC2",
    foregroundColor: "#FFFFFF",
    labelColor: "#FFE08A",
    stampIcon: "coffee",
  };

  it("is optional and none by default", () => {
    expect(programDesignSchema.parse(design).gradient).toBeNull();
  });

  it("needs both ends as #RRGGBB", () => {
    expect(
      programDesignSchema.safeParse({ ...design, gradient: { from: "#603BC2" } }).success,
    ).toBe(false);
    expect(
      programDesignSchema.parse({ ...design, gradient: { from: "#603bc2", to: "#1d4e89" } })
        .gradient,
    ).toEqual({ from: "#603BC2", to: "#1D4E89" });
  });
});
