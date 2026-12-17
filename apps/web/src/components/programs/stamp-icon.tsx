import type { StampIcon as StampIconKey } from "@fidelly/domain";
import type { ReactNode } from "react";

/**
 * Stamp icons as small colour illustrations (one 32 × 32 drawing per key, ADR 0011). They are
 * pictures, not UI: their colours live here, in one illustration palette, and do not follow the
 * light or dark theme. Decorative: the name of each icon comes from the messages.
 */
const ink = {
  plum: "#3A2C4F",
  violet: "#603BC2",
  lilac: "#B9A3F5",
  butter: "#FFE08A",
  cream: "#FFF2C9",
  white: "#FFFFFF",
  orange: "#F2A33A",
  toast: "#D9822B",
  brown: "#8A5A3B",
  coffee: "#5B3A29",
  red: "#E5484D",
  pink: "#F590B5",
  green: "#47B07A",
  blue: "#4C9BE0",
  steel: "#AEB4C2",
} as const;

const drawings: Record<StampIconKey, ReactNode> = {
  stamp: (
    <>
      <ellipse cx="16" cy="7" rx="5" ry="4" fill={ink.violet} />
      <rect x="14" y="10" width="4" height="7" rx="1" fill={ink.lilac} />
      <rect x="7" y="17" width="18" height="6" rx="2" fill={ink.red} />
      <rect x="5" y="25" width="22" height="3" rx="1.5" fill={ink.plum} opacity="0.35" />
    </>
  ),
  coffee: (
    <>
      <path
        d="M11 4c-1 2 1 3 0 5M16 3c-1 2 1 3 0 5M21 4c-1 2 1 3 0 5"
        stroke={ink.steel}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M6 12h17v7a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7z"
        fill={ink.white}
        stroke={ink.plum}
        strokeWidth="1.2"
      />
      <ellipse cx="14.5" cy="12.5" rx="8" ry="1.8" fill={ink.coffee} />
      <path d="M23 14h2a3 3 0 0 1 0 6h-2" stroke={ink.plum} strokeWidth="1.6" fill="none" />
      <ellipse cx="15" cy="28" rx="11" ry="1.8" fill={ink.toast} />
    </>
  ),
  star: (
    <>
      <path
        d="M16 3l3.9 8 8.8 1.2-6.4 6.1 1.6 8.7L16 22.8 8.1 27l1.6-8.7-6.4-6.1 8.8-1.2z"
        fill={ink.butter}
        stroke={ink.orange}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M16 8l2 4.3 4.6.6"
        stroke={ink.white}
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </>
  ),
  heart: (
    <>
      <path
        d="M16 28S4 20.5 4 12.5A6.5 6.5 0 0 1 16 9a6.5 6.5 0 0 1 12 3.5C28 20.5 16 28 16 28z"
        fill={ink.red}
      />
      <path
        d="M9 10.5a3.5 3.5 0 0 0-2 3"
        stroke={ink.white}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
    </>
  ),
  scissors: (
    <>
      <path d="M13 17L26 4M19 17L6 4" stroke={ink.steel} strokeWidth="3" strokeLinecap="round" />
      <circle cx="10" cy="23" r="4.5" fill="none" stroke={ink.red} strokeWidth="3" />
      <circle cx="22" cy="23" r="4.5" fill="none" stroke={ink.red} strokeWidth="3" />
      <circle cx="16" cy="14.5" r="1.4" fill={ink.plum} />
    </>
  ),
  pizza: (
    <>
      <path d="M4 7c8-4 16-4 24 0L16 29z" fill={ink.butter} />
      <path d="M4 7c8-4 16-4 24 0l-1.5 3c-7-3.5-14-3.5-21 0z" fill={ink.toast} />
      <circle cx="12" cy="13" r="2.2" fill={ink.red} />
      <circle cx="19.5" cy="14" r="2.2" fill={ink.red} />
      <circle cx="15.5" cy="20" r="2" fill={ink.red} />
      <circle cx="17" cy="10.5" r="0.9" fill={ink.green} />
    </>
  ),
  ice_cream: (
    <>
      <path d="M10 15h12l-6 14z" fill={ink.orange} />
      <path d="M12 17l7 7M16 16l4 4M20 17l-7 7M16 16l-3.5 3.5" stroke={ink.toast} strokeWidth="1" />
      <circle cx="16" cy="11" r="6.5" fill={ink.pink} />
      <circle cx="11" cy="14" r="2.5" fill={ink.pink} />
      <circle cx="21" cy="14" r="2.5" fill={ink.pink} />
      <circle cx="16" cy="4" r="2" fill={ink.red} />
      <path
        d="M13.5 8.5a3 3 0 0 1 2.5-1.5"
        stroke={ink.white}
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </>
  ),
  paw: (
    <>
      <ellipse cx="16" cy="21" rx="7" ry="6" fill={ink.brown} />
      <ellipse cx="7.5" cy="13.5" rx="2.6" ry="3.4" fill={ink.brown} />
      <ellipse cx="12.5" cy="8" rx="2.6" ry="3.4" fill={ink.brown} />
      <ellipse cx="19.5" cy="8" rx="2.6" ry="3.4" fill={ink.brown} />
      <ellipse cx="24.5" cy="13.5" rx="2.6" ry="3.4" fill={ink.brown} />
      <ellipse cx="14" cy="19" rx="2" ry="1.2" fill={ink.white} opacity="0.35" />
    </>
  ),
  gift: (
    <>
      <rect x="5" y="13" width="22" height="15" rx="2" fill={ink.red} />
      <rect
        x="4"
        y="9"
        width="24"
        height="6"
        rx="1.5"
        fill={ink.red}
        stroke={ink.white}
        strokeWidth="0.8"
      />
      <rect x="14" y="9" width="4" height="19" fill={ink.butter} />
      <path
        d="M16 9c-3-5-8-4-7-1s7 1 7 1zM16 9c3-5 8-4 7-1s-7 1-7 1z"
        fill={ink.butter}
        stroke={ink.orange}
        strokeWidth="1"
      />
    </>
  ),
  sparkles: (
    <>
      <path
        d="M13 4l2.2 6.8L22 13l-6.8 2.2L13 22l-2.2-6.8L4 13l6.8-2.2z"
        fill={ink.butter}
        stroke={ink.orange}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M24 18l1.2 3.3 3.3 1.2-3.3 1.2L24 27l-1.2-3.3-3.3-1.2 3.3-1.2z" fill={ink.lilac} />
      <path d="M24 3l.8 2.2 2.2.8-2.2.8L24 9l-.8-2.2L21 6l2.2-.8z" fill={ink.pink} />
    </>
  ),
  croissant: (
    <>
      <path
        d="M4 20c2-7 7-11 12-11s10 4 12 11c-2 2-4 2-6 0-1-4-3-6-6-6s-5 2-6 6c-2 2-4 2-6 0z"
        fill={ink.orange}
      />
      <path
        d="M11 15.5c1.5 1 2 3 2 5M21 15.5c-1.5 1-2 3-2 5M16 9v5"
        stroke={ink.toast}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8 13.5c1-1.5 2.5-2.5 4-3"
        stroke={ink.cream}
        strokeWidth="1.3"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  burger: (
    <>
      <path d="M5 13a11 8 0 0 1 22 0z" fill={ink.orange} />
      <circle cx="11" cy="9" r="0.8" fill={ink.cream} />
      <circle cx="16" cy="7.5" r="0.8" fill={ink.cream} />
      <circle cx="21" cy="9" r="0.8" fill={ink.cream} />
      <path d="M4 15.5c2 1.5 4-1 6 .5s4-1 6 .5 4-1 6 .5 4-1 6 .5v-2H4z" fill={ink.green} />
      <path d="M5 17h22l-3 3H8z" fill={ink.butter} />
      <rect x="5" y="18.5" width="22" height="4" rx="2" fill={ink.coffee} />
      <path d="M5 24h22a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill={ink.orange} />
    </>
  ),
  cupcake: (
    <>
      <path d="M8 17h16l-2.5 11h-11z" fill={ink.violet} />
      <path d="M12 17l1 11M16 17v11M20 17l-1 11" stroke={ink.lilac} strokeWidth="1" />
      <path d="M7 17c-1-4 2-6 4-6 0-3 3-5 5-5s5 2 5 5c2 0 5 2 4 6z" fill={ink.pink} />
      <circle cx="16" cy="5" r="2" fill={ink.red} />
      <path
        d="M11 12l1 .5M19 10l.5 1M14 14l1-.5M21 14l-1 .3"
        stroke={ink.butter}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </>
  ),
  donut: (
    <>
      <circle cx="16" cy="16" r="12" fill={ink.orange} />
      <path
        d="M5 15c0-6 5-10 11-10s11 4 11 10c0 2-2 2-3 1s-2 1-3 0-2 1-3 0-2 1-3 0-2 1-3 0-2 1-3 0-2 1-3 0-1 1-1-1z"
        fill={ink.pink}
      />
      <circle cx="16" cy="16" r="3.8" fill={ink.white} stroke={ink.toast} strokeWidth="1" />
      <path
        d="M10 9l1.5 1M20 8l-1 1.3M23 12l-1.6.4M13 6.5l.3 1.4M9 13l1.5-.3"
        stroke={ink.butter}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M17 7.5l.2 1.5M21.5 15l-1.3.5"
        stroke={ink.blue}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </>
  ),
  beer: (
    <>
      <rect
        x="7"
        y="10"
        width="15"
        height="18"
        rx="2"
        fill={ink.butter}
        stroke={ink.orange}
        strokeWidth="1.2"
      />
      <path
        d="M22 13h2.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5H22"
        stroke={ink.orange}
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M6 10a3 3 0 0 1 3-4 4 4 0 0 1 6-1 3.5 3.5 0 0 1 6 1 3 3 0 0 1 2 4z"
        fill={ink.white}
        stroke={ink.steel}
        strokeWidth="1"
      />
      <path d="M11 14v10M15 14v10M19 14v10" stroke={ink.orange} strokeWidth="1.2" opacity="0.6" />
      <circle cx="13" cy="19" r="0.8" fill={ink.white} />
      <circle cx="17" cy="22" r="0.7" fill={ink.white} />
    </>
  ),
  nail_polish: (
    <>
      <rect x="12.5" y="3" width="7" height="10" rx="1.5" fill={ink.plum} />
      <rect x="11" y="12" width="10" height="3" rx="1" fill={ink.steel} />
      <path
        d="M9 18a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z"
        fill={ink.pink}
      />
      <path
        d="M11.5 18.5v6"
        stroke={ink.white}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
    </>
  ),
  shirt: (
    <>
      <path
        d="M11 4l-7 4 3 6 3-1.5V28h12V12.5l3 1.5 3-6-7-4c-.5 2-2.5 3.5-5 3.5S11.5 6 11 4z"
        fill={ink.blue}
      />
      <path
        d="M11 4c.5 2 2.5 3.5 5 3.5S20.5 6 21 4"
        stroke={ink.white}
        strokeWidth="1.3"
        fill="none"
      />
      <rect x="18" y="14" width="3" height="3" rx="0.6" fill={ink.white} opacity="0.5" />
    </>
  ),
  shopping_bag: (
    <>
      <path d="M11 11V8a5 5 0 0 1 10 0v3" stroke={ink.plum} strokeWidth="2" fill="none" />
      <path d="M6 10h20l-1.5 18h-17z" fill={ink.violet} />
      <path d="M6 10h20l-.3 3.5H6.3z" fill={ink.lilac} />
      <circle cx="11" cy="15" r="1.2" fill={ink.butter} />
      <circle cx="21" cy="15" r="1.2" fill={ink.butter} />
    </>
  ),
  flower: (
    <>
      <path d="M16 18v11" stroke={ink.green} strokeWidth="2" />
      <path d="M16 24c-3-3-7-3-8-1 2 2 5 2 8 1zM16 26c3-3 7-3 8-1-2 2-5 2-8 1z" fill={ink.green} />
      <circle cx="16" cy="6.5" r="4" fill={ink.pink} />
      <circle cx="21.5" cy="10.5" r="4" fill={ink.pink} />
      <circle cx="19.5" cy="16.5" r="4" fill={ink.pink} />
      <circle cx="12.5" cy="16.5" r="4" fill={ink.pink} />
      <circle cx="10.5" cy="10.5" r="4" fill={ink.pink} />
      <circle cx="16" cy="12" r="3.2" fill={ink.butter} stroke={ink.orange} strokeWidth="1" />
    </>
  ),
  dumbbell: (
    <>
      <rect x="9" y="14.5" width="14" height="3" rx="1.5" fill={ink.plum} />
      <rect x="4" y="9" width="5" height="14" rx="2" fill={ink.violet} />
      <rect x="23" y="9" width="5" height="14" rx="2" fill={ink.violet} />
      <rect x="1.5" y="12" width="2.5" height="8" rx="1" fill={ink.steel} />
      <rect x="28" y="12" width="2.5" height="8" rx="1" fill={ink.steel} />
      <path
        d="M5.5 11v5M24.5 11v5"
        stroke={ink.white}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.6"
      />
    </>
  ),
};

/** One stamp icon, drawn at the size of its className. Always decorative (aria-hidden). */
export function StampIcon({
  icon,
  className,
}: {
  readonly icon: StampIconKey;
  readonly className?: string;
}) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" className={className}>
      {drawings[icon]}
    </svg>
  );
}
