import { Skeleton } from "@fidelly/ui/components/skeleton";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

/**
 * Loading states shaped like the section that is coming (CLAUDE.md §7: designed loading
 * states), so the page does not jump when the data arrives. Announced once to screen readers;
 * the pulse stops with reduced motion (Skeleton).
 */
export async function LoadingFrame({ children }: { readonly children: ReactNode }) {
  const t = await getTranslations("state");
  return (
    <div className="grid gap-6" aria-busy="true">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      {children}
    </div>
  );
}

export function HeaderSkeleton({ actions = 0 }: { readonly actions?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-2.5">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {actions > 0 ? (
        <div className="flex gap-2">
          {Array.from({ length: actions }, (_, index) => (
            <Skeleton key={index} className="h-9 w-36 rounded-full" />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** A card-shaped block: the real surface with grey bars inside, not a flat grey rectangle. */
export function CardSkeleton({
  className = "",
  children,
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  return <div className={`surface-card p-4 sm:p-5 ${className}`}>{children}</div>;
}

export function FilterBarSkeleton({ fields = 3 }: { readonly fields?: number }) {
  return (
    <CardSkeleton className="flex flex-wrap items-end gap-3">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="grid min-w-36 flex-1 gap-2">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-11 w-28 rounded-full" />
    </CardSkeleton>
  );
}

export function StatTilesSkeleton({ count = 4 }: { readonly count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <CardSkeleton key={index} className="grid gap-3">
          <div className="flex items-center gap-2">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-32" />
        </CardSkeleton>
      ))}
    </div>
  );
}

// Literal classes so Tailwind generates them.
const BAR_HEIGHTS = [
  "h-[40%]",
  "h-[65%]",
  "h-[50%]",
  "h-[80%]",
  "h-[55%]",
  "h-[90%]",
  "h-[70%]",
  "h-[60%]",
  "h-[85%]",
  "h-[45%]",
  "h-[75%]",
  "h-[95%]",
] as const;

export function ChartSkeleton({ height = "h-64" }: { readonly height?: string }) {
  return (
    <CardSkeleton className="grid gap-4">
      <Skeleton className="h-5 w-40" />
      <div className={`flex items-end gap-2 ${height}`}>
        {BAR_HEIGHTS.map((bar, index) => (
          <Skeleton key={index} className={`flex-1 rounded-t-md rounded-b-none ${bar}`} />
        ))}
      </div>
    </CardSkeleton>
  );
}

export function TableSkeleton({ rows = 8 }: { readonly rows?: number }) {
  return (
    <CardSkeleton className="grid gap-0 p-0 sm:p-0">
      <div className="flex gap-4 border-b border-border px-4 py-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="hidden h-3 w-32 md:block" />
        <Skeleton className="ml-auto h-3 w-20" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
        >
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4 w-36 max-w-full" />
            <Skeleton className="h-3 w-48 max-w-full md:hidden" />
          </div>
          <Skeleton className="hidden h-4 w-44 md:block" />
          <Skeleton className="hidden h-4 w-24 lg:block" />
          <div className="flex gap-1">
            {Array.from({ length: 5 }, (_, dot) => (
              <Skeleton key={dot} className="size-3.5 rounded-full" />
            ))}
          </div>
        </div>
      ))}
    </CardSkeleton>
  );
}

export function CardListSkeleton({
  count = 4,
  columns = "md:grid-cols-2",
}: {
  readonly count?: number;
  readonly columns?: string;
}) {
  return (
    <div className={`grid gap-3 ${columns}`}>
      {Array.from({ length: count }, (_, index) => (
        <CardSkeleton key={index} className="flex items-start gap-4">
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4.5 w-40 max-w-full" />
            <Skeleton className="h-3.5 w-56 max-w-full" />
          </div>
        </CardSkeleton>
      ))}
    </div>
  );
}
