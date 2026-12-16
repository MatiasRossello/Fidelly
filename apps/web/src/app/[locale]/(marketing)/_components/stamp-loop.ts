import type { Transition } from "motion/react";

/**
 * One shared timeline for everything that reacts to the "new stamp" moment:
 * the stamp itself, the progress counter and the "+1 stamp" toast.
 * Same duration and repeat, so they stay in sync.
 */
export const STAMP_LOOP_TIMES = [0, 0.1, 0.18, 0.86, 1];

export const stampLoopTransition: Transition = {
  duration: 4.2,
  times: STAMP_LOOP_TIMES,
  repeat: Infinity,
  repeatDelay: 0.8,
  ease: "easeOut",
  // Starts after the page loader (~1 s) and the hero entrance.
  delay: 2.8,
};

/** Visible while the new stamp is on the card. */
export const shownDuringStamp = { opacity: [0, 1, 1, 1, 0] };

/** Visible while the new stamp is NOT on the card. */
export const hiddenDuringStamp = { opacity: [1, 0, 0, 0, 1] };
