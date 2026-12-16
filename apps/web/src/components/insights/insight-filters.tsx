import { insightPeriods, type InsightPeriod } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { getTranslations } from "next-intl/server";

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
      className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="insights-period">{t("period")}</Label>
        <NativeSelect
          id="insights-period"
          name="periodo"
          defaultValue={period}
          className="w-full [&_select]:h-11 [&_select]:text-base"
        >
          {insightPeriods.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {t(`periods.${value}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="insights-branch">{t("branch")}</Label>
        <NativeSelect
          id="insights-branch"
          name="sucursal"
          defaultValue={branchId ?? ""}
          className="w-full [&_select]:h-11 [&_select]:text-base"
        >
          <NativeSelectOption value="">{t("allBranches")}</NativeSelectOption>
          {branches.map((branch) => (
            <NativeSelectOption key={branch.id} value={branch.id}>
              {branch.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit" variant="outline" className="h-11">
        {t("apply")}
      </Button>
    </form>
  );
}
