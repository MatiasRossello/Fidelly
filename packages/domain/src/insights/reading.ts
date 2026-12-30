import type { InsightPeriod, InsightSummary, PeriodRange } from "./period";

/* What Analíticas says in plain words: the numbers next to the period before, the busiest day
   and hour, and how many customers out of ten come back. */

/** How a period's days are drawn: few enough bars to read each one. */
export type SeriesStep = "day" | "week" | "month";

export function seriesStep(period: InsightPeriod): SeriesStep {
  if (period === "12m") return "month";
  return period === "90d" ? "week" : "day";
}

/** The window of the same length that ends where this one starts. */
export function previousRange(range: PeriodRange): PeriodRange {
  const length = range.to.getTime() - range.from.getTime();
  return { ...range, from: new Date(range.from.getTime() - length), to: range.from };
}

export interface DayCounts {
  /** Calendar date, YYYY-MM-DD. */
  readonly bucket: string;
  readonly signups: number;
  readonly stamps: number;
  readonly redemptions: number;
}

/** First day (Monday, or the 1st) of the week or month a calendar date falls in. */
function startOf(date: string, step: SeriesStep): string {
  if (step === "day") return date;
  if (step === "month") return `${date.slice(0, 7)}-01`;
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** Adds consecutive days up into weeks (from Monday) or months. */
export function groupDays(days: readonly DayCounts[], step: SeriesStep): DayCounts[] {
  const groups = new Map<string, DayCounts>();
  for (const day of days) {
    const bucket = startOf(day.bucket, step);
    const group = groups.get(bucket);
    groups.set(bucket, {
      bucket,
      signups: (group?.signups ?? 0) + day.signups,
      stamps: (group?.stamps ?? 0) + day.stamps,
      redemptions: (group?.redemptions ?? 0) + day.redemptions,
    });
  }
  return [...groups.values()];
}

/** Position of the highest value; null when all are zero or the first place is shared. */
export function peakIndex(values: readonly number[]): number | null {
  const max = Math.max(0, ...values);
  if (max === 0) return null;
  const first = values.indexOf(max);
  return values.lastIndexOf(max) === first ? first : null;
}

/** "`returned` of every `outOf` customers": exact up to ten customers, out of ten from there. */
export interface ReturnReading {
  readonly returned: number;
  readonly outOf: number;
  /** The rounding hid someone: fewer than one in ten, or not quite all. */
  readonly nearly: "none" | "all" | null;
}

export function returnReading(
  summary: Pick<InsightSummary, "stampedCards" | "returningCards">,
): ReturnReading | null {
  const { stampedCards, returningCards } = summary;
  if (stampedCards === 0) return null;
  if (stampedCards <= 10) return { returned: returningCards, outOf: stampedCards, nearly: null };
  const returned = Math.round((returningCards / stampedCards) * 10);
  if (returned === 0 && returningCards > 0) return { returned, outOf: 10, nearly: "none" };
  if (returned === 10 && returningCards < stampedCards) {
    return { returned, outOf: 10, nearly: "all" };
  }
  return { returned, outOf: 10, nearly: null };
}
