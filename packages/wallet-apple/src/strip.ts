import "server-only";
import { stampRows, type StripRenderer, type StripRequest, type StripScale } from "@fidelly/domain";
import sharp from "sharp";

// Store card strip: 375 × 144 points (Apple "Pass Design and Creation").
const WIDTH = 375;
const HEIGHT = 144;
const PADDING = 12;
// Brand reward colour (CLAUDE.md §7): stamps earned are Butter Yellow with a Deep Plum tick.
const EARNED = "#FFE08A";
const TICK = "#241D32";
// Partial rewards ahead (ADR 0011): a soft butter disc with a small star, so they stand out.
const MILESTONE_FILL = "#FFF2C9";

/** Five-pointed star centred on (cx, cy). */
function starPath(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.45;
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join(" L")} Z`;
}

/** SVG of the strip in points; sharp rasterises it at the requested density. */
export function stripSvg(request: StripRequest): string {
  const total = request.stampsRequired;
  // At most five stamps per row (see stampRows); rows are centred.
  const layout = stampRows(total);
  const longest = Math.max(...layout);
  const cell = Math.min((WIDTH - PADDING * 2) / longest, (HEIGHT - PADDING * 2) / layout.length);
  const radius = (cell * 0.8) / 2;
  const offsetY = (HEIGHT - cell * layout.length) / 2;
  const circles: string[] = [];
  let row = 0;
  let firstOfRow = 0;
  for (let index = 0; index < total; index += 1) {
    if (index - firstOfRow >= (layout[row] ?? 0)) {
      firstOfRow = index;
      row += 1;
    }
    const inRow = layout[row] ?? 0;
    const offsetX = (WIDTH - cell * inRow) / 2;
    const cx = offsetX + cell * (index - firstOfRow) + cell / 2;
    const cy = offsetY + cell * row + cell / 2;
    if (index < request.stamps) {
      const tick = `M${String(cx - radius * 0.4)} ${String(cy)} l${String(radius * 0.3)} ${String(radius * 0.3)} l${String(radius * 0.55)} ${String(-radius * 0.6)}`;
      circles.push(
        `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius)}" fill="${EARNED}"/>`,
        `<path d="${tick}" fill="none" stroke="${TICK}" stroke-width="${String(radius * 0.18)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    } else if (request.milestones.includes(index + 1)) {
      const star = starPath(cx, cy, radius * 0.45);
      circles.push(
        `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius)}" fill="${MILESTONE_FILL}" stroke="${EARNED}" stroke-width="${String(radius * 0.12)}"/>`,
        `<path d="${star}" fill="${TICK}" fill-opacity="0.75"/>`,
      );
    } else {
      circles.push(
        `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius * 0.92)}" fill="none" stroke="${request.foregroundColor}" stroke-opacity="0.6" stroke-width="${String(radius * 0.12)}"/>`,
      );
    }
  }
  // A diagonal blend when the program has a gradient (ADR 0014); the plain colour otherwise.
  const gradient = request.gradient
    ? `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${request.gradient.from}"/><stop offset="1" stop-color="${request.gradient.to}"/></linearGradient></defs>`
    : "";
  const fill = request.gradient ? "url(#g)" : request.backgroundColor;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(WIDTH)}" height="${String(HEIGHT)}" viewBox="0 0 ${String(WIDTH)} ${String(HEIGHT)}">${gradient}<rect width="100%" height="100%" fill="${fill}"/>${circles.join("")}</svg>`;
}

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
