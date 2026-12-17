import { returnRate, type InsightSummary } from "@fidelly/domain";
import {
  Gift,
  Repeat,
  Smartphone,
  Sparkles,
  Stamp,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

type Tone = "default" | "primary" | "reward";

const toneClasses: Record<Tone, { card: string; icon: string; detail: string }> = {
  default: {
    card: "surface-card",
    icon: "bg-primary-soft text-primary-soft-foreground",
    detail: "text-muted-foreground",
  },
  primary: {
    card: "rounded-2xl bg-primary text-primary-foreground shadow-raised",
    icon: "bg-primary-foreground/15 text-primary-foreground",
    detail: "text-primary-foreground/85",
  },
  reward: {
    card: "rounded-2xl bg-accent text-accent-foreground shadow-card",
    icon: "bg-accent-foreground/10 text-accent-foreground",
    detail: "text-accent-foreground/80",
  },
};

export function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone = "default",
  className = "",
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly detail?: string;
  readonly icon: LucideIcon;
  readonly tone?: Tone;
  readonly className?: string;
}) {
  const classes = toneClasses[tone];
  return (
    <div className={`grid content-start gap-2 p-4 sm:p-5 ${classes.card} ${className}`}>
      <dt className="flex items-start justify-between gap-2 text-sm font-semibold">
        <span className={tone === "default" ? "text-muted-foreground" : ""}>{label}</span>
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${classes.icon}`}
        >
          <Icon aria-hidden="true" className="size-4.5" />
        </span>
      </dt>
      <dd className="text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">{value}</dd>
      {detail ? <dd className={`text-sm ${classes.detail}`}>{detail}</dd> : null}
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
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat
        label={t("customersTotal")}
        value={number(summary.customersTotal)}
        icon={Users}
        tone="primary"
      />
      <Stat label={t("customersNew")} value={number(summary.customersNew)} icon={UserPlus} />
      <Stat
        icon={Smartphone}
        label={t("installed")}
        value={number(summary.cardsApple + summary.cardsGoogle)}
        detail={t("installedDetail", {
          apple: number(summary.cardsApple),
          google: number(summary.cardsGoogle),
        })}
      />
      <Stat
        icon={Stamp}
        label={t("stampsGiven")}
        value={number(summary.stampsGiven)}
        detail={t("stampsDetail", { manual: summary.manualAdjustments })}
      />
      <Stat
        label={t("rewardsRedeemed")}
        value={number(summary.rewardsRedeemed)}
        icon={Gift}
        tone="reward"
      />
      <Stat
        label={t("active")}
        value={number(summary.activeCards30d)}
        detail={t("activeDetail")}
        icon={Sparkles}
      />
      <Stat
        icon={Repeat}
        className="col-span-2"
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
