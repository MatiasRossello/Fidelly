"use client";

import { Button } from "@fidelly/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@fidelly/ui/components/sheet";
import { ChevronRight, CircleAlert, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useDesktop } from "@/components/use-desktop";

export interface OptionItem {
  readonly id: string;
  readonly icon: LucideIcon;
  readonly title: string;
  /** The current value, in short ("10 min", "Activado"). */
  readonly summary: ReactNode;
  readonly error: string | null;
  /** What opens in the sheet to change it. */
  readonly content: ReactNode;
  /** A line under the sheet title. */
  readonly description?: string;
}

/**
 * Settings that are rarely changed, as a list like iPhone Settings: each row shows its value
 * and opens a sheet to change it (from the bottom on phones, from the side on desktop). The
 * changes go to the same save bar as the rest of the program.
 */
export function OptionsList({
  items,
  open,
  onOpenChange,
  readOnly,
}: {
  readonly items: readonly OptionItem[];
  readonly open: string | null;
  readonly onOpenChange: (id: string | null) => void;
  readonly readOnly: boolean;
}) {
  const t = useTranslations("programs.editor.options");
  const common = useTranslations("common");
  const desktop = useDesktop();
  const current = items.find((item) => item.id === open);
  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(item.id);
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left outline-none transition-colors hover:bg-primary-soft/50 focus-visible:bg-primary-soft/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <span className="grid min-w-0 flex-1">
                  <span className="font-semibold">{item.title}</span>
                  {item.error ? (
                    <span className="flex items-center gap-1 text-sm font-medium text-destructive">
                      <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
                      {item.error}
                    </span>
                  ) : (
                    <span className="truncate text-sm text-muted-foreground">{item.summary}</span>
                  )}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet
        open={current !== undefined}
        onOpenChange={(next) => {
          if (!next) onOpenChange(null);
        }}
      >
        <SheetContent
          side={desktop ? "right" : "bottom"}
          closeLabel={common("close")}
          className="gap-0 overflow-y-auto data-[side=bottom]:max-h-[90dvh] data-[side=bottom]:rounded-t-3xl data-[side=right]:inset-y-auto data-[side=right]:top-4 data-[side=right]:right-4 data-[side=right]:h-auto data-[side=right]:max-h-[calc(100dvh-2rem)] data-[side=right]:w-[calc(100%-2rem)] data-[side=right]:rounded-3xl data-[side=right]:border data-[side=right]:sm:max-w-md"
        >
          {current ? (
            <>
              <SheetHeader>
                <SheetTitle className="text-lg font-extrabold">{current.title}</SheetTitle>
                {current.description ? (
                  <SheetDescription>{current.description}</SheetDescription>
                ) : null}
              </SheetHeader>
              <fieldset disabled={readOnly} className="grid gap-5 px-4 pb-2">
                {current.content}
              </fieldset>
              <SheetFooter className="pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    onOpenChange(null);
                  }}
                >
                  {t("done")}
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
