import { returnRate, type InsightSummary } from "@fidelly/domain";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

function Stat({
  label,
  value,
  detail,
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly detail?: string;
}) {
  return (
    <div className="grid content-start gap-1 rounded-2xl border border-border bg-surface p-4">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-extrabold tabular-nums">{value}</dd>
      {detail ? <dd className="text-sm text-muted-foreground">{detail}</dd> : null}
    </div>
  );
}

/** The Resumen indicators (CLAUDE.md §7.1) as stat tiles: a number needs no chart. */
export async function SummaryCards({ summary }: { readonly summary: InsightSummary }) {
  const t = await getTranslations("insights.cards");
  const format = await getFormatter();
  const number = (value: number) => format.number(value);
  const rate = returnRate(summary);
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label={t("customersTotal")} value={number(summary.customersTotal)} />
      <Stat label={t("customersNew")} value={number(summary.customersNew)} />
      <Stat
        label={t("installed")}
        value={number(summary.cardsApple + summary.cardsGoogle)}
        detail={t("installedDetail", {
          apple: number(summary.cardsApple),
          google: number(summary.cardsGoogle),
        })}
      />
      <Stat
        label={t("stampsGiven")}
        value={number(summary.stampsGiven)}
        detail={t("stampsDetail", { manual: summary.manualAdjustments })}
      />
      <Stat label={t("rewardsRedeemed")} value={number(summary.rewardsRedeemed)} />
      <Stat label={t("active")} value={number(summary.activeCards30d)} detail={t("activeDetail")} />
      <Stat
        label={t("returnRate")}
        value={
          rate === null
            ? t("noData")
            : format.number(rate, { style: "percent", maximumFractionDigits: 0 })
        }
        detail={t("returnRateDetail")}
      />
    </dl>
  );
}
