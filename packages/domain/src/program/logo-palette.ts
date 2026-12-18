import { contrastRatio, hexColorSchema, AA_TEXT_CONTRAST, type HexColor } from "../shared/color";
import type { CardGradient } from "./program";

/** One pixel of the logo, 0–255 per channel (alpha included). */
export interface LogoPixel {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

/** The card colours taken from a logo: the "Del logo" style (ADR 0014). */
export interface LogoStyle {
  readonly backgroundColor: HexColor;
  readonly foregroundColor: HexColor;
  readonly labelColor: HexColor;
  readonly gradient: CardGradient;
}

interface Hsl {
  readonly h: number;
  readonly s: number;
  readonly l: number;
}

const WHITE = "#FFFFFF";
const PLUM = "#241D32";
const BUTTER = "#FFE08A";
const VIOLET = "#603BC2";
const HUE_BINS = 24;
/** Below this share of opaque pixels, colour is a detail of the logo, not its colour. */
const MIN_COLOR_SHARE = 0.04;
/** A second colour counts when it weighs at least this much of the first one. */
const MIN_SECOND_WEIGHT = 0.12;
/** Hues closer than this (degrees) read as the same colour. */
const MIN_HUE_DISTANCE = 30;

const hex = (value: string): HexColor => hexColorSchema.parse(value);

function toHsl(r: number, g: number, b: number): Hsl {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === rn ? ((gn - bn) / d + 6) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function toHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  const byte = (value: number) =>
    Math.round(Math.min(Math.max((value + m) * 255, 0), 255))
      .toString(16)
      .padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`.toUpperCase();
}

const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** Moves the lightness towards dark (or light) until the text colour reads (WCAG AA). */
function readableWith(color: Hsl, text: string): Hsl {
  const step = text === WHITE ? -0.02 : 0.02;
  let current = color;
  for (let i = 0; i < 60 && contrastRatio(toHex(current), text) < AA_TEXT_CONTRAST; i += 1) {
    current = { ...current, l: Math.min(Math.max(current.l + step, 0), 1) };
  }
  return current;
}

interface Swatch {
  readonly color: Hsl;
  readonly weight: number;
}

/** Colourful pixels grouped by hue: the heaviest groups are the logo's colours. */
function dominantColors(pixels: readonly LogoPixel[]): Swatch[] {
  const opaque = pixels.filter((pixel) => pixel.a >= 128);
  const bins = Array.from({ length: HUE_BINS }, () => ({ r: 0, g: 0, b: 0, n: 0, weight: 0 }));
  let colourful = 0;
  for (const { r, g, b } of opaque) {
    const { h, s, l } = toHsl(r, g, b);
    if (s < 0.25 || l < 0.12 || l > 0.92) continue;
    colourful += 1;
    const bin = bins[Math.floor(h / (360 / HUE_BINS)) % HUE_BINS];
    if (!bin) continue;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bin.n += 1;
    // Livelier pixels weigh more, so an outline does not beat the brand colour.
    bin.weight += 0.5 + s;
  }
  if (opaque.length === 0 || colourful / opaque.length < MIN_COLOR_SHARE) return [];
  return bins
    .filter((bin) => bin.n > 0)
    .map((bin) => ({
      color: toHsl(bin.r / bin.n, bin.g / bin.n, bin.b / bin.n),
      weight: bin.weight,
    }))
    .sort((a, b) => b.weight - a.weight);
}

/** The brand palette, for logos without colour (all black, white or grey). */
const fallback: LogoStyle = {
  backgroundColor: hex(VIOLET),
  foregroundColor: hex(WHITE),
  labelColor: hex(BUTTER),
  gradient: { from: hex(VIOLET), to: hex("#2E2490") },
};

/**
 * The "Del logo" card style (ADR 0014): the logo's main colour as the background (darkened, or
 * kept light with plum text, so the text passes AA), a gradient to its second colour (or a
 * nearby shade) for the stamp strip, and labels in butter yellow when they read.
 */
export function logoStyleFromPixels(pixels: readonly LogoPixel[]): LogoStyle {
  const [first, ...rest] = dominantColors(pixels);
  if (!first) return fallback;
  const base = first.color;
  const light = contrastRatio(toHex(base), PLUM) >= AA_TEXT_CONTRAST && base.l >= 0.6;
  const text = contrastRatio(toHex(base), WHITE) >= AA_TEXT_CONTRAST || !light ? WHITE : PLUM;
  const background = readableWith(base, text);
  const second = rest.find(
    (swatch) =>
      swatch.weight >= first.weight * MIN_SECOND_WEIGHT &&
      hueDistance(swatch.color.h, base.h) >= MIN_HUE_DISTANCE,
  );
  const shade: Hsl = second
    ? second.color
    : {
        h: (background.h + 25) % 360,
        s: Math.min(background.s + 0.1, 1),
        l: text === WHITE ? background.l - 0.12 : background.l + 0.08,
      };
  const end = readableWith({ ...shade, l: Math.min(Math.max(shade.l, 0.05), 0.95) }, text);
  const backgroundHex = toHex(background);
  const label = [BUTTER, VIOLET, text].find(
    (candidate) => contrastRatio(candidate, backgroundHex) >= AA_TEXT_CONTRAST,
  );
  return {
    backgroundColor: hex(backgroundHex),
    foregroundColor: hex(text),
    labelColor: hex(label ?? text),
    gradient: { from: hex(backgroundHex), to: hex(toHex(end)) },
  };
}
