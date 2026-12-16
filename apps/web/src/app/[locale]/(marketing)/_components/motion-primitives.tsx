"use client";

import {
  MotionConfig,
  stagger,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";
import { useRef, type PointerEvent, type ReactNode } from "react";

import { cn } from "@fidelly/ui/lib/utils";
import { motion } from "./csp-motion";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.25 } as const;

/** Applies the user's reduced-motion preference to every animation below it. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** Where it comes from: below (default), left, right, or scaled down. */
  from?: "below" | "left" | "right" | "scale";
};

const REVEAL_FROM = {
  below: { opacity: 0, y: 32 },
  left: { opacity: 0, x: -64 },
  right: { opacity: 0, x: 64 },
  scale: { opacity: 0, scale: 0.92, y: 24 },
} as const;

/** Fades and slides its content in the first time it scrolls into view. */
export function Reveal({ children, className, delay = 0, from = "below" }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial={REVEAL_FROM[from]}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.75, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

const groupVariants: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: stagger(0.11, { startDelay: 0.05 }) } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 36, rotate: -1.5 },
  shown: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.7, ease: EASE_OUT } },
};

/** A list whose items enter one after another when it scrolls into view. */
export function StaggerList({
  children,
  className,
  ordered = false,
}: {
  children: ReactNode;
  className?: string;
  ordered?: boolean;
}) {
  const props = {
    className,
    variants: groupVariants,
    initial: "hidden",
    whileInView: "shown",
    viewport: { once: true, amount: 0.15 },
  } as const;
  return ordered ? (
    <motion.ol {...props}>{children}</motion.ol>
  ) : (
    <motion.ul {...props}>{children}</motion.ul>
  );
}

/**
 * Item of a StaggerList. With `spotlight`, a soft brand glow follows the pointer
 * and the card lifts a little on hover.
 */
export function StaggerItem({
  children,
  className,
  spotlight = false,
}: {
  children: ReactNode;
  className?: string;
  spotlight?: boolean;
}) {
  const glowX = useMotionValue(-400);
  const glowY = useMotionValue(-400);
  const glow = useMotionTemplate`radial-gradient(320px circle at ${glowX}px ${glowY}px, var(--spotlight), transparent 70%)`;

  const handleMove = (event: PointerEvent<HTMLLIElement>) => {
    if (!spotlight || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    glowX.set(event.clientX - rect.left);
    glowY.set(event.clientY - rect.top);
  };

  return (
    <motion.li
      variants={itemVariants}
      onPointerMove={handleMove}
      whileHover={spotlight ? { y: -6 } : undefined}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className={cn("relative isolate overflow-hidden", className)}
    >
      {spotlight ? (
        <motion.span
          aria-hidden="true"
          style={{ backgroundImage: glow }}
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
        />
      ) : null}
      {children}
    </motion.li>
  );
}

/** Moves its content vertically while the page scrolls past it (depth effect). */
export function Parallax({
  children,
  className,
  offset = 40,
}: {
  children: ReactNode;
  className?: string;
  offset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const raw = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const y = useSpring(raw, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Gentle endless up-and-down float. */
export function Float({
  children,
  className,
  distance = 10,
  duration = 5,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  distance?: number;
  duration?: number;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      animate={{ y: [0, -distance, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

/** Thin brand bar at the top that fills as the page is read. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
    />
  );
}
