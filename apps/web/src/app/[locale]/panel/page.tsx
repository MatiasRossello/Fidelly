import { Button } from "@fidelly/ui/components/button";
import { ChartColumn, LayoutDashboard } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { InsightFilters } from "@/components/insights/insight-filters";
import { SummaryCards } from "@/components/insights/summary-cards";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { Link } from "@/i18n/navigation";
import { insightScopeOf } from "@/lib/insight-scope";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadInsights } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("summary");
}

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Resumen (CLAUDE.md §7.1): the business at a glance, by period and branch. */
export default async function SummaryPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const scope = insightScopeOf(await searchParams);
  const insights = await loadInsights(owner, scope);
  const panel = await getTranslations("panel");
  const t = await getTranslations("insights");
  const section = await getTranslations("sections.summary");
  const format = await getFormatter();
  const empty = insights.summary.customersTotal === 0 && insights.summary.stampsGiven === 0;
  const query = new URLSearchParams({
    periodo: scope.period,
    ...(insights.branch ? { sucursal: insights.branch.id } : {}),
  }).toString();

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-3xl">{panel("welcome", { business: owner.business.name })}</h1>
        <p className="text-muted-foreground">{section("title")}</p>
      </div>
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
        })}
      </p>
      {empty ? (
        <EmptyState
          icon={LayoutDashboard}
          title={t("emptyTitle")}
          action={
            <Button asChild>
              <Link href={paths.scanner}>{t("emptyAction")}</Link>
            </Button>
          }
        >
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <>
          <SummaryCards summary={insights.summary} />
          <Button asChild variant="outline" className="w-fit">
            <Link href={`${paths.analytics}?${query}`}>
              <ChartColumn aria-hidden="true" />
              {t("analyticsLink")}
            </Link>
          </Button>
        </>
      )}
    </div>
  );
}
