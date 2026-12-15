import { z } from "zod";

/** `#RRGGBB`, stored upper-case so equal colours compare equal. */
export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((value) => value.toUpperCase())
  .brand<"HexColor">();
export type HexColor = z.infer<typeof hexColorSchema>;

/** WCAG 2.2 AA minimum for normal text (CLAUDE.md §7). */
export const AA_TEXT_CONTRAST = 4.5;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a `#RRGGBB` colour. */
export function relativeLuminance(hex: string): number {
  const digits = /^#([0-9a-fA-F]{6})$/.exec(hex)?.[1];
  if (!digits) throw new Error(`expected #RRGGBB, got ${hex}`);
  const [r, g, b] = [0, 2, 4].map((offset) =>
    channel(parseInt(digits.slice(offset, offset + 2), 16)),
  );
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

/** WCAG contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

export function meetsAA(foreground: string, background: string): boolean {
  return contrastRatio(foreground, background) >= AA_TEXT_CONTRAST;
}
