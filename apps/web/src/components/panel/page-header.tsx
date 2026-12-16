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
  children,
}: {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly eyebrow?: ReactNode;
  readonly actions?: ReactNode;
  /** Extra content under the description (badges, a status line). */
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="grid min-w-0 gap-1.5">
        {eyebrow}
        <h1 className="text-3xl text-balance sm:text-4xl">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-base text-pretty text-muted-foreground">{description}</p>
        ) : null}
        {children}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div> : null}
    </header>
  );
}
