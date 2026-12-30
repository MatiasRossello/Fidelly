import { ChartColumn } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BusyTimes } from "@/components/insights/busy-times";
import { InsightExplorer } from "@/components/insights/insight-explorer";
import { InsightFilterBar } from "@/components/insights/insight-filter-bar";
import { ReturningCustomers } from "@/components/insights/returning-customers";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
import { sectionMetadata } from "@/components/panel/section-page";
import type { InsightSummary } from "@fidelly/domain";
import { insightScopeOf } from "@/lib/insight-scope";
import { requireOwner } from "@/server/auth/guards";
import { loadAnalytics } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("analytics");
}

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const countsOf = (summary: InsightSummary) => ({
  stamps: summary.stampsGiven,
  signups: summary.customersNew,
  redemptions: summary.rewardsRedeemed,
});

/**
 * Analíticas (CLAUDE.md §7.3), to be read without knowing about charts: each block says its
 * answer in words and draws it below. Counted in Postgres under RLS.
 */
export default async function AnalyticsPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const scope = insightScopeOf(await searchParams);
  const insights = await loadAnalytics(owner, scope);
  const section = await getTranslations("sections.analytics");
  const { summary } = insights;
  const empty = summary.customersTotal === 0 && summary.stampsGiven === 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-6">
      <PageHeader
        title={section("title")}
        actions={
          <InsightFilterBar
            period={scope.period}
            branchId={insights.branch?.id ?? null}
            branches={insights.branches.map((branch) => ({ id: branch.id, name: branch.name }))}
          />
        }
      />
      {empty ? (
        <EmptyState icon={ChartColumn} title={section("emptyTitle")}>
          {section("emptyBody")}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <InsightExplorer
            totals={countsOf(summary)}
            before={countsOf(insights.before)}
            series={insights.series}
            step={insights.step}
            branches={insights.comparison}
            branchId={insights.branch?.id ?? null}
            aside={<ReturningCustomers summary={summary} />}
          />
          <BusyTimes cells={insights.heatmap} />
        </div>
      )}
    </div>
  );
}
