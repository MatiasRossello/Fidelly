import "server-only";
import type { StripRenderer, StripRequest, StripScale } from "@fidelly/domain";
import sharp from "sharp";
import { EARNED, STRIP_HEIGHT as HEIGHT, STRIP_WIDTH as WIDTH, stripSvg } from "./strip-layout";

/** StripRenderer with sharp: no text, so no fonts are needed on the server. */
export class SharpStripRenderer implements StripRenderer {
  async render(request: StripRequest, scale: StripScale): Promise<Uint8Array> {
    const png = await sharp(Buffer.from(stripSvg(request)), { density: 72 * scale })
      .resize(WIDTH * scale, HEIGHT * scale)
      .png()
      .toBuffer();
    return new Uint8Array(png);
  }
}

/**
 * Logo for businesses that have not uploaded one: Google Wallet requires a program logo. A ring in
 * the card's colours at 660 × 660 px (Google's recommended size); no text, so no fonts.
 */
export async function placeholderLogo(background: string, foreground: string): Promise<Uint8Array> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="660" height="660" viewBox="0 0 660 660"><rect width="660" height="660" fill="${background}"/><circle cx="330" cy="330" r="200" fill="none" stroke="${foreground}" stroke-width="48"/><circle cx="330" cy="330" r="90" fill="${EARNED}"/></svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}
