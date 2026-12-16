import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * WCAG 2.2 AA contrast for every text/background pair of the brand palette (CLAUDE.md §7).
 * Reads the real values from globals.css, so a palette change cannot skip this check.
 */
const css = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");

function readTheme(selector: ":root" | ".dark"): Map<string, string> {
  const block = new RegExp(`${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  if (!block) throw new Error(`theme block ${selector} not found`);
  const raw = new Map(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [
      match[1] ?? "",
      (match[2] ?? "").trim(),
    ]),
  );
  const resolve = (value: string, depth = 0): string => {
    const reference = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
    if (!reference) return value;
    if (depth > 5) throw new Error(`circular reference in ${value}`);
    return resolve(raw.get(reference) ?? light.get(reference) ?? value, depth + 1);
  };
  return new Map([...raw].map(([name, value]) => [name, resolve(value)]));
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) throw new Error(`expected a 6-digit hex colour, got ${hex}`);
  const channels = [0, 2, 4].map(
    (offset) => parseInt(match[1]?.slice(offset, offset + 2) ?? "0", 16) / 255,
  );
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const light = readTheme(":root");
const dark = readTheme(".dark");

const TEXT = 4.5;
const NON_TEXT = 3;

// [foreground token, background token, minimum ratio]
const pairs: [string, string, number][] = [
  ["foreground", "background", TEXT],
  ["foreground", "surface", TEXT],
  ["foreground", "surface-elevated", TEXT],
  ["muted-foreground", "background", TEXT],
  ["muted-foreground", "surface", TEXT],
  ["muted-foreground", "primary-soft", TEXT],
  ["primary", "background", TEXT],
  ["primary", "surface", TEXT],
  ["primary-foreground", "primary", TEXT],
  ["primary-soft-foreground", "primary-soft", TEXT],
  ["accent-foreground", "accent", TEXT],
  ["accent-soft-foreground", "accent-soft", TEXT],
  ["destructive", "background", TEXT],
  ["destructive", "surface", TEXT],
  ["destructive-foreground", "destructive", TEXT],
  ["ring", "background", NON_TEXT],
  ["ring", "surface", NON_TEXT],
  ["input", "background", NON_TEXT],
  ["input", "surface", NON_TEXT],
];

/** Blends a colour over an opaque background, like `bg-destructive/10` over a surface. */
function tint(colour: string, over: string, opacity: number): string {
  const channel = (hex: string, offset: number) => parseInt(hex.slice(1 + offset, 3 + offset), 16);
  const mixed = [0, 2, 4].map((offset) =>
    Math.round(opacity * channel(colour, offset) + (1 - opacity) * channel(over, offset)),
  );
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Destructive button and badge: `text-destructive` over a translucent destructive tint.
 * Keep in step with the bg-destructive/* classes in button.tsx and badge.tsx (rest, hover).
 */
const destructiveTints = { light: [0.1, 0.2], dark: [0.08, 0.12] } as const;
const tintBackgrounds = ["background", "surface", "surface-elevated"] as const;

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s theme contrast (WCAG 2.2 AA)", (name, theme) => {
  it.each(pairs)("%s on %s ≥ %s:1", (fg, bg, minimum) => {
    const foreground = theme.get(fg);
    const background = theme.get(bg);
    expect(foreground, `token --${fg}`).toBeDefined();
    expect(background, `token --${bg}`).toBeDefined();
    expect(contrast(foreground ?? "", background ?? "")).toBeGreaterThanOrEqual(minimum);
  });

  it.each(tintBackgrounds.flatMap((bg) => destructiveTints[name].map((opacity) => [bg, opacity])))(
    "destructive on its tint over %s at %s ≥ 4.5:1",
    (bg, opacity) => {
      const destructive = theme.get("destructive") ?? "";
      const background = theme.get(String(bg)) ?? "";
      const tinted = tint(destructive, background, Number(opacity));
      expect(contrast(destructive, tinted)).toBeGreaterThanOrEqual(TEXT);
    },
  );
});
