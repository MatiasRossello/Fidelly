"use client";

import type { BranchComparison } from "@fidelly/db";
import { peakIndex, type DayCounts, type SeriesStep } from "@fidelly/domain";
import { ArrowDown, ArrowUp, Equal, Gift, Stamp, UserPlus, type LucideIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { Column } from "@/components/insights/column";
import { InsightCard } from "@/components/insights/insight-card";

const METRICS = ["stamps", "signups", "redemptions"] as const;
type Metric = (typeof METRICS)[number];
type Counts = Readonly<Record<Metric, number>>;

const ICONS: Record<Metric, LucideIcon> = { stamps: Stamp, signups: UserPlus, redemptions: Gift };

/** Dates under the chart: all of them when they are few, about six otherwise. */
const labelStep = (bars: number) => (bars <= 13 ? 1 : Math.ceil(bars / 6));

/** "8 más que antes", against the period before. Nothing to say when that one was empty. */
function Change({
  now,
  before,
  selected,
}: {
  readonly now: number;
  readonly before: number;
  readonly selected: boolean;
}) {
  const t = useTranslations("insights.explorer");
  if (before === 0) return null;
  const difference = now - before;
  const Icon = difference === 0 ? Equal : difference > 0 ? ArrowUp : ArrowDown;
  return (
    <span
      className={`flex items-start gap-1 text-xs font-semibold sm:text-sm ${selected ? "" : "text-muted-foreground"}`}
    >
      <Icon aria-hidden="true" className="mt-px size-3.5 shrink-0 sm:mt-0.5" strokeWidth={2.6} />
      {difference === 0
        ? t("same")
        : t(difference > 0 ? "more" : "fewer", { count: Math.abs(difference) })}
    </span>
  );
}

/**
 * The heart of Analíticas (CLAUDE.md §7.3): three big numbers, and touching one shows how it
 * went over the period and in each branch. One measure at a time, so there is nothing to decode.
 */
export function InsightExplorer({
  totals,
  before,
  series,
  step,
  branches,
  branchId,
  aside,
}: {
  readonly totals: Counts;
  readonly before: Counts;
  readonly series: readonly DayCounts[];
  readonly step: SeriesStep;
  /** Empty when the business has a single branch. */
  readonly branches: readonly BranchComparison[];
  /** The branch chosen in the filter, if any. */
  readonly branchId: string | null;
  /** Shown beside the chart, under the branches. */
  readonly aside: ReactNode;
}) {
  const t = useTranslations("insights.explorer");
  const format = useFormatter();
  const [metric, setMetric] = useState<Metric>("stamps");

  return (
    <div className="grid grid-cols-1 gap-4">
      <div role="group" aria-label={t("choose")} className="grid grid-cols-3 gap-2 sm:gap-4">
        {METRICS.map((key) => {
          const Icon = ICONS[key];
          const selected = key === metric;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setMetric(key);
              }}
              className={`flex min-w-0 flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:gap-1.5 sm:p-5 ${
                selected
                  ? "border-primary bg-primary text-primary-foreground shadow-raised"
                  : "border-border/70 bg-surface shadow-card hover:bg-primary-soft"
              }`}
            >
              <span className="flex w-full items-start justify-between gap-2 text-xs font-semibold sm:text-sm">
                {t(`metrics.${key}`)}
                <Icon aria-hidden="true" className="hidden size-5 shrink-0 sm:block" />
              </span>
              <span className="mt-auto text-3xl font-extrabold tracking-tight sm:text-5xl">
                {format.number(totals[key])}
              </span>
              <Change now={totals[key]} before={before[key]} selected={selected} />
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TimeChart
          // A new measure or period starts with nothing pointed at.
          key={`${metric}-${series[0]?.bucket ?? ""}-${step}`}
          metric={metric}
          series={series}
          step={step}
          className="lg:col-span-2"
        />
        <div className="flex min-w-0 flex-col gap-4">
          {branches.length > 1 ? (
            <BranchRanking metric={metric} branches={branches} branchId={branchId} />
          ) : null}
          {aside}
        </div>
      </div>
    </div>
  );
}

/**
 * The period as columns. The title names the best day; pointing at a column, dragging a finger
 * or using the arrow keys shows any other one there. A native range input takes all three.
 */
function TimeChart({
  metric,
  series,
  step,
  className,
}: {
  readonly metric: Metric;
  readonly series: readonly DayCounts[];
  readonly step: SeriesStep;
  readonly className: string;
}) {
  const t = useTranslations("insights.explorer");
  const format = useFormatter();
  const [pointed, setPointed] = useState<number | null>(null);
  const pointing = useRef(false);

  const values = series.map((point) => point[metric]);
  const max = Math.max(...values);
  const best = peakIndex(values);
  const shown = pointed ?? best;
  const every = labelStep(series.length);

  // Buckets are calendar dates: format them as such, in UTC, so no zone shifts the day.
  const dateOf = (
    index: number,
    options: Pick<Intl.DateTimeFormatOptions, "weekday" | "day" | "month" | "year">,
  ) =>
    format.dateTime(new Date(`${series[index]?.bucket ?? "2024-01-01"}T12:00:00Z`), {
      ...options,
      timeZone: "UTC",
    });
  const fullDate = (index: number) => {
    if (step === "month") return dateOf(index, { month: "long", year: "numeric" });
    if (step === "week") {
      return t("weekOf", { date: dateOf(index, { day: "numeric", month: "long" }) });
    }
    return dateOf(index, { weekday: "long", day: "numeric", month: "long" });
  };
  const axisDate = (index: number) => {
    if (step === "month") return dateOf(index, { month: "short" });
    if (step === "day" && series.length <= 8) return dateOf(index, { weekday: "short" });
    return dateOf(index, { day: "numeric", month: "numeric" });
  };
  const amount = (index: number) => t(`amount.${metric}`, { count: values[index] ?? 0 });

  const pointAt = (event: React.PointerEvent<HTMLInputElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * series.length);
    setPointed(Math.min(series.length - 1, Math.max(0, index)));
  };

  return (
    <InsightCard
      id="time-chart"
      label={
        max === 0
          ? t("nothing")
          : pointed !== null
            ? fullDate(pointed)
            : best === null
              ? t(`metrics.${metric}`)
              : t(`best.${step}`)
      }
      answer={
        max === 0 || shown === null ? null : pointed !== null ? amount(pointed) : fullDate(shown)
      }
      className={className}
    >
      <div className="mt-auto grid gap-1.5">
        <div className="relative h-52 rounded-lg has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:h-64">
          <div aria-hidden="true" className="flex h-full">
            {values.map((value, index) => (
              <div key={series[index]?.bucket} className="h-full min-w-0 flex-1">
                <Column
                  value={value}
                  max={max}
                  highlighted={shown === null || index === shown}
                  number={index === shown && value > 0 ? format.number(value) : null}
                />
              </div>
            ))}
          </div>
          {max === 0 ? null : (
            <input
              type="range"
              min={0}
              max={series.length - 1}
              value={shown ?? series.length - 1}
              aria-label={t(`metrics.${metric}`)}
              aria-valuetext={`${fullDate(shown ?? series.length - 1)}: ${amount(shown ?? series.length - 1)}`}
              className="absolute inset-0 h-full w-full cursor-pointer touch-pan-y opacity-0"
              onChange={(event) => {
                // While pointing, the column under the pointer wins over the thumb's position.
                if (!pointing.current) setPointed(event.target.valueAsNumber);
              }}
              onPointerDown={(event) => {
                pointing.current = true;
                pointAt(event);
              }}
              onPointerMove={pointAt}
              onPointerUp={() => {
                pointing.current = false;
              }}
              onPointerCancel={() => {
                pointing.current = false;
              }}
              onPointerLeave={(event) => {
                // A finger lifts to read: its column stays. The mouse leaving clears it.
                if (event.pointerType === "mouse") setPointed(null);
              }}
              onBlur={() => {
                setPointed(null);
              }}
            />
          )}
        </div>
        <div aria-hidden="true" className="flex h-4 text-xs text-muted-foreground">
          {values.map((_, index) => (
            <span
              key={series[index]?.bucket}
              className="flex min-w-0 flex-1 justify-center whitespace-nowrap"
            >
              {index % every === Math.floor(every / 2) ? axisDate(index) : null}
            </span>
          ))}
        </div>
      </div>
    </InsightCard>
  );
}

/** The branches from most to least, for the chosen measure. */
function BranchRanking({
  metric,
  branches,
  branchId,
}: {
  readonly metric: Metric;
  readonly branches: readonly BranchComparison[];
  readonly branchId: string | null;
}) {
  const t = useTranslations("insights.explorer");
  const format = useFormatter();
  const max = Math.max(1, ...branches.map((branch) => branch[metric]));
  const ranked = [...branches].sort((a, b) => b[metric] - a[metric]);
  return (
    <InsightCard id="branch-ranking" label={t("branches")} answer={null}>
      <ol className="grid gap-4">
        {ranked.map((branch) => (
          <li key={branch.branchId} className="grid gap-1.5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-semibold">{branch.name}</span>
              <span className="font-extrabold">{format.number(branch[metric])}</span>
            </p>
            <svg aria-hidden="true" className="h-3 w-full rounded-full bg-primary-soft">
              <rect
                width={`${String((branch[metric] / max) * 100)}%`}
                height="100%"
                rx="6"
                className={`transition-all duration-500 ${
                  branchId === null || branch.branchId === branchId
                    ? "fill-primary"
                    : "fill-primary/45"
                }`}
              />
            </svg>
          </li>
        ))}
      </ol>
    </InsightCard>
  );
}
