import "server-only";
import { createHash } from "node:crypto";
import type { StripRenderer, StripRequest } from "@fidelly/domain";
import sharp from "sharp";
import type { PassJson } from "./pass-json";

/** Files of a pass by their path inside the .pkpass archive. */
export type PassFiles = Readonly<Record<string, Uint8Array>>;

const SCALES = [1, 2, 3] as const;
const suffix = (scale: number) => (scale === 1 ? "" : `@${String(scale)}x`);

// Icon 29 × 29 pt (required); logo up to 160 × 50 pt.
const ICON = 29;
const LOGO = { width: 160, height: 50 };

async function iconAt(logo: Uint8Array | null, background: string, scale: number) {
  const size = ICON * scale;
  const canvas = sharp({
    create: { width: size, height: size, channels: 4, background },
  });
  if (logo === null) return canvas.png().toBuffer();
  const inner = await sharp(logo)
    .resize(Math.round(size * 0.8), Math.round(size * 0.8), { fit: "contain", background: "#0000" })
    .png()
    .toBuffer();
  return canvas
    .composite([{ input: inner, gravity: "centre" }])
    .png()
    .toBuffer();
}

async function logoAt(logo: Uint8Array, scale: number) {
  return sharp(logo)
    .resize(LOGO.width * scale, LOGO.height * scale, { fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
}

/** pass.json plus icon, logo and strip at @1x, @2x and @3x. */
export async function passFiles(input: {
  readonly passJson: PassJson;
  readonly logo: Uint8Array | null;
  readonly strip: StripRequest;
  readonly renderer: StripRenderer;
}): Promise<PassFiles> {
  const files: Record<string, Uint8Array> = {
    "pass.json": Buffer.from(JSON.stringify(input.passJson)),
  };
  const background = input.strip.backgroundColor;
  for (const scale of SCALES) {
    files[`icon${suffix(scale)}.png`] = await iconAt(input.logo, background, scale);
    files[`strip${suffix(scale)}.png`] = await input.renderer.render(input.strip, scale);
    if (input.logo !== null) files[`logo${suffix(scale)}.png`] = await logoAt(input.logo, scale);
  }
  return files;
}

/** manifest.json: SHA-1 of every file, as the device checks it against the signature. */
export function manifestOf(files: PassFiles): Record<string, string> {
  return Object.fromEntries(
    Object.entries(files)
      .filter(([name]) => name !== "manifest.json" && name !== "signature")
      .map(([name, bytes]) => [name, createHash("sha1").update(bytes).digest("hex")]),
  );
}
