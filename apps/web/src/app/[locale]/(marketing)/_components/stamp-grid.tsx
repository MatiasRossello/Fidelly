"use client";

import { Coffee, type LucideIcon } from "lucide-react";

import { cn } from "@fidelly/ui/lib/utils";

import { stampLoopTransition } from "./stamp-loop";
import { motion } from "./csp-motion";

type StampGridProps = {
  earned: number;
  total: number;
  /** Animates the next stamp being "pressed" onto the card, in a loop. */
  animateNext?: boolean;
  columns?: 5 | 10;
  size?: "sm" | "md" | "lg";
  /** Icon on earned stamps (the coffee cup by default). */
  icon?: LucideIcon;
  className?: string;
};

const sizeClasses = {
  sm: "size-7 [&_svg]:size-3.5",
  md: "size-9 [&_svg]:size-4",
  lg: "size-10 sm:size-12 [&_svg]:size-5 sm:[&_svg]:size-6",
} as const;

type StampProps = { size: keyof typeof sizeClasses; icon: LucideIcon };

function EarnedStamp({ size, icon: Icon }: StampProps) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full bg-pass-label text-accent-foreground shadow-[inset_0_-2px_0_0_rgb(0_0_0/0.12)]",
        sizeClasses[size],
      )}
    >
      <Icon aria-hidden="true" strokeWidth={2.4} />
    </span>
  );
}

function EmptyStamp({ size }: { size: keyof typeof sizeClasses }) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full border-2 border-dashed border-pass-foreground/35",
        sizeClasses[size],
      )}
    />
  );
}

function PressedStamp({ size, icon }: StampProps) {
  return (
    <span className={cn("relative grid place-items-center", sizeClasses[size])}>
      <EmptyStamp size={size} />
      <motion.span
        className="absolute inset-0 motion-reduce:hidden"
        initial={{ opacity: 0, scale: 1.9, rotate: -28 }}
        animate={{
          opacity: [0, 1, 1, 1, 0],
          scale: [1.9, 0.92, 1, 1, 1],
          rotate: [-28, 0, 0, 0, 0],
        }}
        transition={stampLoopTransition}
      >
        <EarnedStamp size={size} icon={icon} />
      </motion.span>
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 rounded-full border-2 border-pass-label motion-reduce:hidden"
        initial={{ opacity: 0, scale: 1 }}
        animate={{ opacity: [0, 0.9, 0, 0, 0], scale: [1, 1, 2.1, 2.1, 1] }}
        transition={stampLoopTransition}
      />
    </span>
  );
}

/** The stamp progress of a card. Purely visual: the text equivalent is rendered next to it. */
export function StampGrid({
  earned,
  total,
  animateNext = false,
  columns = 5,
  size = "md",
  icon = Coffee,
  className,
}: StampGridProps) {
  // Under prefers-reduced-motion the pressed stamp is hidden with CSS (no hydration mismatch).
  const animatedIndex = animateNext ? earned : -1;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid w-fit gap-2 sm:gap-2.5",
        columns === 5 ? "grid-cols-5" : "grid-cols-10",
        className,
      )}
    >
      {Array.from({ length: total }, (_, index) => {
        if (index < earned) return <EarnedStamp key={index} size={size} icon={icon} />;
        if (index === animatedIndex) return <PressedStamp key={index} size={size} icon={icon} />;
        return <EmptyStamp key={index} size={size} />;
      })}
    </div>
  );
}
