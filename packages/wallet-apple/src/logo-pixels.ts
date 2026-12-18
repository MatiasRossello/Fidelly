import "server-only";
import type { LogoPixel } from "@fidelly/domain";
import sharp from "sharp";

/** Side of the thumbnail the logo is read at: enough for its colours, cheap to read. */
const SIDE = 48;

/**
 * The pixels of a logo (PNG) at 48 × 48, for the "Del logo" card style (ADR 0014). Lives next to
 * the strip renderer, the other place that needs sharp.
 */
export async function logoPixels(png: Uint8Array): Promise<LogoPixel[]> {
  const { data, info } = await sharp(png)
    .resize(SIDE, SIDE, { fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels: LogoPixel[] = [];
  for (let index = 0; index + 3 < data.length; index += info.channels) {
    pixels.push({
      r: data[index] ?? 0,
      g: data[index + 1] ?? 0,
      b: data[index + 2] ?? 0,
      a: data[index + 3] ?? 0,
    });
  }
  return pixels;
}
