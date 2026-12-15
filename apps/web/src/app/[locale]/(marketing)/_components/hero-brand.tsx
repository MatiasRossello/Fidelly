"use client";

import { motion } from "motion/react";

import { cn } from "@fidelly/ui/lib/utils";

import { cssom } from "./cssom";

const BREATHE = { duration: 7, repeat: Infinity, ease: "easeInOut" } as const;
/** Every card of the isotype leans the same way. */
const TILT = -18;
/** How far the layers drift apart at the peak of a breath (1 = resting position). */
const SPREAD = 1.25;

interface Layer {
  id: string;
  className: string;
  width: number;
  height: number;
  /** Offset of the card's centre from the front card's centre, in px. */
  x: number;
  y: number;
  /** Depth behind the front card, in px. */
  z: number;
}

/**
 * The isotype redrawn in layers, back to front, measured on assets/isotipos/fidelly-color.png:
 * a butter card peeking over the top, a violet card with a pink end on the right, a violet
 * card at the bottom left, a large orange card at the bottom and the violet front card.
 */
const LAYERS: readonly Layer[] = [
  {
    id: "top",
    className: "bg-[linear-gradient(160deg,var(--iso-yellow),var(--iso-orange))]",
    width: 188,
    height: 100,
    x: -4,
    y: -40,
    z: -80,
  },
  {
    id: "right",
    className: "bg-[linear-gradient(90deg,var(--iso-violet-back)_45%,var(--iso-pink))]",
    width: 198,
    height: 104,
    x: 30,
    y: -32,
    z: -60,
  },
  {
    id: "left",
    className: "bg-[linear-gradient(135deg,var(--iso-violet),var(--iso-violet-back))]",
    width: 198,
    height: 104,
    x: -20,
    y: 43,
    z: -40,
  },
  {
    id: "bottom",
    className: "bg-[linear-gradient(170deg,var(--iso-yellow),var(--iso-orange)_70%)]",
    width: 204,
    height: 104,
    x: 25,
    y: 40,
    z: -20,
  },
];

const FRONT = { width: 218, height: 110 };

/** Card size, centred on the stage. Applied through the CSSOM (see ./cssom). */
function cardBox(width: number, height: number) {
  return cssom({
    width: `${width}px`,
    height: `${height}px`,
    marginLeft: `${-width / 2}px`,
    marginTop: `${-height / 2}px`,
  });
}

/**
 * Phone hero centrepiece: the Fidelly isotype, alive. It floats, its cards breathe slightly
 * apart in 3D and a glass sheen crosses the front card now and then.
 * Purely decorative; under reduced motion it rests as the static logo.
 */
export function HeroBrand({ start }: { start: boolean }) {
  return (
    <motion.div
      aria-hidden="true"
      className="relative grid min-h-60 w-full flex-1 place-items-center sm:hidden"
      initial={{ opacity: 0, scale: 0.6, y: 24 }}
      animate={start ? { opacity: 1, scale: 1, y: 0 } : undefined}
      transition={{ type: "spring", stiffness: 110, damping: 15 }}
    >
      {/* Soft glow in the logo's colours */}
      <div className="absolute size-72 -translate-x-6 rounded-full bg-iso-violet/25 blur-3xl" />
      <div className="absolute size-56 translate-x-10 translate-y-10 rounded-full bg-iso-yellow/35 blur-3xl dark:bg-iso-yellow/20" />

      <div className="relative [perspective:1000px]">
        <motion.div
          className="relative size-0 [transform-style:preserve-3d]"
          animate={{ rotateX: [10, 4, 10], rotateY: [-10, 10, -10], y: [0, -8, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        >
          {LAYERS.map((layer) => (
            <motion.div
              key={layer.id}
              className={cn("absolute rounded-[1.35rem] shadow-lg", layer.className)}
              ref={cardBox(layer.width, layer.height)}
              style={{ rotate: TILT }}
              initial={{ x: layer.x, y: layer.y, z: layer.z }}
              animate={{
                x: [layer.x, layer.x * SPREAD, layer.x],
                y: [layer.y, layer.y * SPREAD, layer.y],
                z: [layer.z, layer.z * 1.6, layer.z],
              }}
              transition={BREATHE}
            />
          ))}

          {/* Front card: deep violet into pink, with a glass sheen */}
          <motion.div
            className="absolute rounded-[1.4rem] bg-[linear-gradient(150deg,var(--iso-violet-deep)_0%,var(--iso-violet)_55%,var(--iso-pink)_105%)] shadow-[0_30px_60px_-20px_rgb(36_29_50/0.55)]"
            ref={cardBox(FRONT.width, FRONT.height)}
            style={{ rotate: TILT }}
            initial={{ z: 30 }}
            animate={{ z: [30, 60, 30] }}
            transition={BREATHE}
          >
            <motion.span
              className="absolute inset-0 rounded-[1.4rem] bg-[linear-gradient(105deg,transparent_35%,color-mix(in_oklab,var(--pass-foreground)_35%,transparent)_50%,transparent_65%)] bg-[length:300%_100%] bg-no-repeat"
              initial={{ backgroundPosition: "130% 0%" }}
              animate={{ backgroundPosition: ["130% 0%", "-30% 0%"] }}
              transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 3.5, ease: "easeInOut" }}
            />
            <span className="absolute inset-0 rounded-[1.4rem] ring-1 ring-pass-foreground/15 ring-inset" />
          </motion.div>
        </motion.div>
      </div>

      {/* Contact shadow */}
      <motion.div
        className="absolute bottom-6 h-4 w-40 rounded-full bg-foreground/15 blur-lg"
        animate={{ scaleX: [1, 0.85, 1], opacity: [0.8, 0.55, 0.8] }}
        transition={BREATHE}
      />
    </motion.div>
  );
}
