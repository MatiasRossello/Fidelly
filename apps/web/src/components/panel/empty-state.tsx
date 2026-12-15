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
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground">
        <Icon aria-hidden="true" className="size-7" />
      </span>
      <h2 className="text-xl">{title}</h2>
      <p className="max-w-md text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
