import { stampRows, type StripRequest } from "@fidelly/domain";
import { stampDrawings } from "./stamp-drawings";

/*
 * The progress strip without sharp or server-only code: the pass renderer rasterises
 * `stripSvg`, and the panel preview draws the same `stripLayout`, so both show one picture.
 */

// Store card strip: 375 × 144 points (Apple "Pass Design and Creation").
export const STRIP_WIDTH = 375;
export const STRIP_HEIGHT = 144;
const PADDING = 12;
// Brand reward colour (CLAUDE.md §7): stamps earned are Butter Yellow.
export const EARNED = "#FFE08A";
const TICK = "#241D32";
// Partial rewards ahead (ADR 0011): a soft butter disc with a small star, so they stand out.
export const MILESTONE_FILL = "#FFF2C9";

export type StripStampKind = "earned" | "milestone" | "empty";

export interface StripStamp {
  /** 1-based. */
  readonly stamp: number;
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly kind: StripStampKind;
}

/** Where each stamp goes: at most five per row, rows centred (see stampRows). */
export function stripLayout(
  request: Pick<StripRequest, "stamps" | "stampsRequired" | "milestones">,
): StripStamp[] {
  const total = request.stampsRequired;
  const layout = stampRows(total);
  const longest = Math.max(...layout);
  const cell = Math.min(
    (STRIP_WIDTH - PADDING * 2) / longest,
    (STRIP_HEIGHT - PADDING * 2) / layout.length,
  );
  const radius = (cell * 0.8) / 2;
  const offsetY = (STRIP_HEIGHT - cell * layout.length) / 2;
  const stamps: StripStamp[] = [];
  let row = 0;
  let firstOfRow = 0;
  for (let index = 0; index < total; index += 1) {
    if (index - firstOfRow >= (layout[row] ?? 0)) {
      firstOfRow = index;
      row += 1;
    }
    const inRow = layout[row] ?? 0;
    const offsetX = (STRIP_WIDTH - cell * inRow) / 2;
    const kind: StripStampKind =
      index < request.stamps
        ? "earned"
        : request.milestones.includes(index + 1)
          ? "milestone"
          : "empty";
    stamps.push({
      stamp: index + 1,
      cx: offsetX + cell * (index - firstOfRow) + cell / 2,
      cy: offsetY + cell * row + cell / 2,
      radius,
      kind,
    });
  }
  return stamps;
}

/** Five-pointed star centred on (cx, cy). */
export function starPath(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.45;
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join(" L")} Z`;
}

/** The square the stamp icon is drawn in, inside an earned stamp. */
export function iconBox(stamp: StripStamp) {
  const size = stamp.radius * 1.4;
  return { x: stamp.cx - size / 2, y: stamp.cy - size / 2, size };
}

function earnedSvg(stamp: StripStamp, request: StripRequest): string {
  const { cx, cy, radius } = stamp;
  const disc = `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius)}" fill="${EARNED}"/>`;
  if (request.stampIcon) {
    const box = iconBox(stamp);
    return `${disc}<svg x="${String(box.x)}" y="${String(box.y)}" width="${String(box.size)}" height="${String(box.size)}" viewBox="0 0 32 32">${stampDrawings[request.stampIcon]}</svg>`;
  }
  const tick = `M${String(cx - radius * 0.4)} ${String(cy)} l${String(radius * 0.3)} ${String(radius * 0.3)} l${String(radius * 0.55)} ${String(-radius * 0.6)}`;
  return `${disc}<path d="${tick}" fill="none" stroke="${TICK}" stroke-width="${String(radius * 0.18)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/** SVG of the strip in points; sharp rasterises it at the requested density. */
export function stripSvg(request: StripRequest): string {
  const circles = stripLayout(request).map((stamp) => {
    const { cx, cy, radius } = stamp;
    if (stamp.kind === "earned") return earnedSvg(stamp, request);
    if (stamp.kind === "milestone") {
      const star = starPath(cx, cy, radius * 0.45);
      return `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius)}" fill="${MILESTONE_FILL}" stroke="${EARNED}" stroke-width="${String(radius * 0.12)}"/><path d="${star}" fill="${TICK}" fill-opacity="0.75"/>`;
    }
    return `<circle cx="${String(cx)}" cy="${String(cy)}" r="${String(radius * 0.92)}" fill="none" stroke="${request.foregroundColor}" stroke-opacity="0.6" stroke-width="${String(radius * 0.12)}"/>`;
  });
  // A diagonal blend when the program has a gradient (ADR 0014); the plain colour otherwise.
  const gradient = request.gradient
    ? `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${request.gradient.from}"/><stop offset="1" stop-color="${request.gradient.to}"/></linearGradient></defs>`
    : "";
  const fill = request.gradient ? "url(#g)" : request.backgroundColor;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(STRIP_WIDTH)}" height="${String(STRIP_HEIGHT)}" viewBox="0 0 ${String(STRIP_WIDTH)} ${String(STRIP_HEIGHT)}">${gradient}<rect width="100%" height="100%" fill="${fill}"/>${circles.join("")}</svg>`;
}
