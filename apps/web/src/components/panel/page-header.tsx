import type { ReactNode } from "react";

/**
 * The top of every panel screen: an optional back link or eyebrow, the one <h1>, a short
 * description and the screen's main actions on the right (below the title on phones).
 */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  inlineActions = false,
  children,
}: {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly eyebrow?: ReactNode;
  readonly actions?: ReactNode;
  /** The actions fit beside the title on phones too (a "⋯" menu, an icon button). */
  readonly inlineActions?: boolean;
  /** Extra content under the description (badges, a status line). */
  readonly children?: ReactNode;
}) {
  return (
    <header
      className={`flex gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4 ${
        inlineActions ? "flex-row items-start justify-between" : "flex-col"
      }`}
    >
      <div className="grid min-w-0 gap-1.5">
        {eyebrow}
        <h1 className="text-2xl text-balance sm:text-4xl">{title}</h1>
        {description ? (
          <p className="line-clamp-2 max-w-2xl text-sm text-pretty text-muted-foreground sm:line-clamp-none sm:text-base">
            {description}
          </p>
        ) : null}
        {children}
      </div>
      {actions ? <div className="flex min-w-0 flex-wrap gap-2 sm:shrink-0">{actions}</div> : null}
    </header>
  );
}
