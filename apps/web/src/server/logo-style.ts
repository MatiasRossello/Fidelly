import "server-only";
import { logoStyleFromPixels, type LogoStyle } from "@fidelly/domain";
import { logoPixels } from "@fidelly/wallet-apple";
import { assetUrl } from "@/lib/assets";
import { logger } from "@/server/logger";

/** Logo paths carry a fresh id on every upload, so a path's style never changes. */
const cache = new Map<string, LogoStyle>();
const CACHE_MAX = 200;

/**
 * The "Del logo" card style of a stored logo (ADR 0014), or null when there is no logo or it
 * cannot be read (the editor then offers only the ready-made styles).
 */
export async function logoStyleOf(logoPath: string | null): Promise<LogoStyle | null> {
  if (logoPath === null) return null;
  const cached = cache.get(logoPath);
  if (cached) return cached;
  try {
    const response = await fetch(assetUrl(logoPath), { cache: "force-cache" });
    if (!response.ok) return null;
    const style = logoStyleFromPixels(
      await logoPixels(new Uint8Array(await response.arrayBuffer())),
    );
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value ?? "");
    cache.set(logoPath, style);
    return style;
  } catch (error) {
    logger.warn("logo_style.unreadable", {
      errorName: error instanceof Error ? error.name : typeof error,
    });
    return null;
  }
}
