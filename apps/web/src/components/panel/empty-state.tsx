import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Designed empty state for a panel section (CLAUDE.md §7). */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly children: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-border/80 bg-surface/60 px-6 py-14 text-center">
      <span className="relative mb-2 flex size-16 items-center justify-center">
        <span aria-hidden="true" className="absolute inset-0 rotate-6 rounded-2xl bg-accent" />
        <span className="relative flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-raised">
          <Icon aria-hidden="true" className="size-7" />
        </span>
      </span>
      <h2 className="text-xl">{title}</h2>
      <p className="max-w-md text-pretty text-muted-foreground">{children}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
