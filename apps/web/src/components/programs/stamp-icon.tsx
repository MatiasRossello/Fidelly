import type { StampIcon as StampIconKey } from "@fidelly/domain";
import { stampDrawings } from "@fidelly/wallet-apple/stamp-drawings";

/**
 * Stamp icons as small colour illustrations (ADR 0011), the same drawings the pass strip shows
 * (stamp-drawings.ts). Pictures, not UI: their colours do not follow the light or dark theme.
 * Decorative: the name of each icon comes from the messages.
 */

/** The drawing as markup for an `<svg viewBox="0 0 32 32">`: constant, our own, never user input. */
export function stampMarkup(icon: StampIconKey) {
  return { __html: stampDrawings[icon] };
}

/** One stamp icon, drawn at the size of its className. Always decorative (aria-hidden). */
export function StampIcon({
  icon,
  className,
}: {
  readonly icon: StampIconKey;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={className}
      dangerouslySetInnerHTML={stampMarkup(icon)}
    />
  );
}
