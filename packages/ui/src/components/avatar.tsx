import type * as React from "react";
import { cn } from "cn";

/** Up to two initials from a name ("Ana Pérez" → "AP"); "?" when there is none. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length === 1 ? [words[0]?.[0]] : [words[0]?.[0], words.at(-1)?.[0]];
  return letters.filter(Boolean).join("").toLocaleUpperCase() || "?";
}

/**
 * Initials in a soft violet circle. Decorative by default (the name is written next to it);
 * `decorative={false}` when the initials are the only visible text of a control.
 */
function Avatar({
  name,
  size = "default",
  tone = "soft",
  decorative = true,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  readonly name: string;
  readonly size?: "sm" | "default" | "lg";
  readonly tone?: "soft" | "primary" | "reward";
  readonly decorative?: boolean;
}) {
  return (
    <span
      aria-hidden={decorative ? true : undefined}
      data-slot="avatar"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-heading font-extrabold select-none",
        size === "sm" && "size-8 text-xs",
        size === "default" && "size-10 text-sm",
        size === "lg" && "size-14 text-lg",
        tone === "soft" && "bg-primary-soft text-primary-soft-foreground",
        tone === "primary" && "bg-primary text-primary-foreground",
        tone === "reward" && "bg-accent text-accent-foreground",
        className,
      )}
      {...props}
    >
      {initialsOf(name)}
    </span>
  );
}

export { Avatar };
