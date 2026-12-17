import { Button } from "@fidelly/ui/components/button";
import { CalendarRange, ChartColumn, LayoutDashboard, Megaphone, ScanLine } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { InsightFilterBar } from "@/components/insights/insight-filter-bar";
import { MainChart } from "@/components/insights/main-chart";
import { SummaryCards } from "@/components/insights/summary-cards";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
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
      <PageHeader
        title={panel("welcome", { business: owner.business.name })}
        description={section("description")}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={paths.campaigns}>
                <Megaphone aria-hidden="true" />
                {panel("newCampaign")}
              </Link>
            </Button>
            {/* On phones the scanner is the raised button of the bottom bar. */}
            <Button asChild className="hidden sm:inline-flex">
              <Link href={paths.scanner}>
                <ScanLine aria-hidden="true" />
                {panel("openScanner")}
              </Link>
            </Button>
          </>
        }
      />
      <InsightFilterBar
        period={scope.period}
        branchId={insights.branch?.id ?? null}
        branches={insights.branches.map((branch) => ({ id: branch.id, name: branch.name }))}
      />
      <p className="flex w-fit items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-sm font-medium text-primary-soft-foreground">
        <CalendarRange aria-hidden="true" className="size-4" />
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
          <MainChart series={insights.series} bucket={insights.range.bucket} />
          <Button asChild variant="ghost" className="w-fit text-primary">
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
