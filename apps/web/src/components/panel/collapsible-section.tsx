"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

const DESKTOP = "(min-width: 64rem)";
function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

/**
 * A panel card whose body folds on phones (tap the title) and always shows from lg up. A link
 * to `#<id>` opens it, so a shortcut at the top of the screen can jump straight to it.
 */
export function CollapsibleSection({
  id,
  title,
  children,
  tone = "default",
  className = "",
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
  readonly tone?: "default" | "danger";
  readonly className?: string;
}) {
  const [open, setOpen] = useState(false);
  // From lg up the body always shows, so the title is a plain heading, not a toggle.
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
  useEffect(() => {
    const openOnHash = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    openOnHash();
    window.addEventListener("hashchange", openOnHash);
    return () => {
      window.removeEventListener("hashchange", openOnHash);
    };
  }, [id]);
  const bodyId = `${id}-body`;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`grid ${
        tone === "danger"
          ? "rounded-2xl border-2 border-dashed border-destructive/40 p-5"
          : "surface-card p-5"
      } ${className}`}
    >
      <h2 id={`${id}-title`} className="text-lg">
        {desktop ? (
          title
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => {
              setOpen((current) => !current);
            }}
            className="-my-2 flex min-h-11 w-full items-center justify-between gap-3 text-left"
          >
            {title}
            <ChevronDown
              aria-hidden="true"
              className={`size-5 shrink-0 text-muted-foreground transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        )}
      </h2>
      <div id={bodyId} className={`${open ? "grid" : "hidden"} mt-4 gap-4 lg:grid`}>
        {children}
      </div>
    </section>
  );
}
