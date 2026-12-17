import { insightPeriods, type InsightPeriod } from "@fidelly/domain";
import { Label } from "@fidelly/ui/components/label";
import { getTranslations } from "next-intl/server";
import { Choice } from "@/components/choice";
import { PendingSubmit } from "@/components/pending-submit";

/** Period and branch, one row above the numbers (a GET form: the URL keeps the view). */
export async function InsightFilters({
  period,
  branchId,
  branches,
}: {
  readonly period: InsightPeriod;
  readonly branchId: string | null;
  readonly branches: readonly { readonly id: string; readonly name: string }[];
}) {
  const t = await getTranslations("insights.filters");
  return (
    <form
      method="get"
      aria-label={t("label")}
      className="grid gap-3 surface-card p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-4"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="insights-period">{t("period")}</Label>
        <Choice
          id="insights-period"
          name="periodo"
          defaultValue={period}
          options={insightPeriods.map((value) => ({ value, label: t(`periods.${value}`) }))}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="insights-branch">{t("branch")}</Label>
        <Choice
          id="insights-branch"
          name="sucursal"
          defaultValue={branchId ?? ""}
          options={[
            { value: "", label: t("allBranches") },
            ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
          ]}
        />
      </div>
      <PendingSubmit variant="secondary" className="h-11 px-6">
        {t("apply")}
      </PendingSubmit>
    </form>
  );
}
