import { ChartColumn } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { BranchComparison } from "@/components/insights/branch-comparison";
import { Heatmap } from "@/components/insights/heatmap";
import { InsightFilters } from "@/components/insights/insight-filters";
import { SeriesSection } from "@/components/insights/series-section";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { insightScopeOf } from "@/lib/insight-scope";
import { requireOwner } from "@/server/auth/guards";
import { loadInsights } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("analytics");
}

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Analíticas (CLAUDE.md §7.3): sign-ups, stamps and redemptions over time, stamps by weekday and
 * hour, and the branches side by side. Counted in Postgres under RLS.
 */
export default async function AnalyticsPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const scope = insightScopeOf(await searchParams);
  const insights = await loadInsights(owner, scope);
  const t = await getTranslations("insights");
  const section = await getTranslations("sections.analytics");
  const format = await getFormatter();
  const { summary } = insights;
  const empty = summary.customersTotal === 0 && summary.stampsGiven === 0;

  return (
    <div className="grid gap-6">
      <h1 className="text-3xl">{section("title")}</h1>
      <InsightFilters
        period={scope.period}
        branchId={insights.branch?.id ?? null}
        branches={insights.branches.map((branch) => ({ id: branch.id, name: branch.name }))}
      />
      <p className="text-sm text-muted-foreground">
        {t("range", {
          from: format.dateTime(insights.range.from, {
            dateStyle: "medium",
            timeZone: insights.timeZone,
          }),
          to: format.dateTime(insights.range.to, {
            dateStyle: "medium",
            timeZone: insights.timeZone,
          }),
        })}{" "}
        {t("timezone", { zone: insights.timeZone })}
      </p>
      {empty ? (
        <EmptyState icon={ChartColumn} title={section("emptyTitle")}>
          {section("emptyBody")}
        </EmptyState>
      ) : (
        <>
          <SeriesSection series={insights.series} bucket={insights.range.bucket} />
          <Heatmap cells={insights.heatmap} />
          {insights.comparison.length > 1 ? <BranchComparison rows={insights.comparison} /> : null}
        </>
      )}
    </div>
  );
}
