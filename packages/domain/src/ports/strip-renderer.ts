import type { CardGradient, StampIcon } from "../program/program";
import type { HexColor } from "../shared/color";

/** What the progress strip shows (CLAUDE.md §4.4): filled and empty stamps over the card colour. */
export interface StripRequest {
  readonly stamps: number;
  readonly stampsRequired: number;
  /** Stamps that carry a partial reward (1-based), drawn apart (ADR 0011). */
  readonly milestones: readonly number[];
  readonly backgroundColor: HexColor;
  readonly foregroundColor: HexColor;
  /** Blends the strip from one colour to another (ADR 0014); null paints it plain. */
  readonly gradient?: CardGradient | null;
  /** Drawn on each earned stamp, as in the panel preview; without it, a tick. */
  readonly stampIcon?: StampIcon;
}

/** Pixel density: Apple wants @1x, @2x and @3x; Google uses the @3x image. */
export type StripScale = 1 | 2 | 3;

/** Renders the strip as PNG. Cached by program design + stamp count, so it must be deterministic. */
export interface StripRenderer {
  render(request: StripRequest, scale: StripScale): Promise<Uint8Array>;
}
