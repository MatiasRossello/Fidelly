"use client";

import { insightPeriods, type InsightPeriod } from "@fidelly/domain";
import { Label } from "@fidelly/ui/components/label";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useTransition } from "react";
import { Choice } from "@/components/choice";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * Period and branch in one compact row: a choice applies itself (no "Ver" button), keeping the
 * view in the URL like the GET form it replaces. The branch list only shows with two or more.
 */
export function InsightFilterBar({
  period,
  branchId,
  branches,
}: {
  readonly period: InsightPeriod;
  readonly branchId: string | null;
  readonly branches: readonly { readonly id: string; readonly name: string }[];
}) {
  const t = useTranslations("insights.filters");
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  // Both choices, kept here: a second choice made before the first page arrives keeps the first.
  const chosen = useRef<Record<"periodo" | "sucursal", string>>({
    periodo: period,
    sucursal: branchId ?? "",
  });

  function apply(key: "periodo" | "sucursal", value: string) {
    chosen.current = { ...chosen.current, [key]: value };
    const next = new URLSearchParams();
    for (const [name, current] of Object.entries(chosen.current)) {
      if (current !== "") next.set(name, current);
    }
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      aria-busy={pending}
      className="flex w-full min-w-0 items-center gap-2 sm:w-auto"
    >
      <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
        <Label htmlFor="insights-period" className="sr-only">
          {t("period")}
        </Label>
        <Choice
          id="insights-period"
          defaultValue={period}
          className="h-10 rounded-full bg-surface"
          onValueChange={(value) => {
            apply("periodo", value);
          }}
          options={insightPeriods.map((value) => ({ value, label: t(`periods.${value}`) }))}
        />
      </div>
      {branches.length > 1 ? (
        <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
          <Label htmlFor="insights-branch" className="sr-only">
            {t("branch")}
          </Label>
          <Choice
            id="insights-branch"
            defaultValue={branchId ?? ""}
            className="h-10 rounded-full bg-surface"
            onValueChange={(value) => {
              apply("sucursal", value);
            }}
            options={[
              { value: "", label: t("allBranches") },
              ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
            ]}
          />
        </div>
      ) : null}
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
        />
      ) : null}
    </div>
  );
}
