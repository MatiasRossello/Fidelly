"use client";

import { Badge } from "@fidelly/ui/components/badge";
import { SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * A list's filters in one form. On phones only the search shows, with a "Filtros" button (and
 * how many are on) that unfolds the rest; from md up everything stays in one row as before.
 * The fields are always in the form, folded or not, so the search keeps every filter.
 */
export function FilterDisclosure({
  label,
  active,
  search,
  quick,
  more,
}: {
  readonly label: string;
  /** Filters currently applied, besides the search. */
  readonly active: number;
  readonly search: ReactNode;
  /** Shown next to the search from md up. */
  readonly quick: ReactNode;
  /** Shown under that row. */
  readonly more: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
        <div className="flex items-end gap-2 md:contents">
          <div className="min-w-0 flex-1 md:contents">{search}</div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="filter-panel"
            onClick={() => {
              setOpen((current) => !current);
            }}
            className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors md:hidden ${
              open || active > 0
                ? "border-primary bg-primary-soft text-primary-soft-foreground"
                : "border-input bg-surface"
            }`}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            {label}
            {active > 0 ? (
              <Badge className="h-5 min-w-5 rounded-full px-1.5">{active}</Badge>
            ) : null}
          </button>
        </div>
        <div
          id="filter-panel"
          className={`${open ? "grid" : "hidden"} grid-cols-2 gap-3 md:contents`}
        >
          {quick}
        </div>
      </div>
      <div className={`${open ? "grid" : "hidden"} gap-3 md:grid`}>{more}</div>
    </>
  );
}
