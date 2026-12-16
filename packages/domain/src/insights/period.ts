import { z } from "zod";

/** Periods of Resumen and Analíticas: rolling windows ending now (CLAUDE.md §7). */
export const insightPeriods = ["7d", "30d", "90d", "12m"] as const;
export type InsightPeriod = (typeof insightPeriods)[number];
export const insightPeriodSchema = z.enum(insightPeriods).catch("30d");

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS: Record<InsightPeriod, number> = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 };

export interface PeriodRange {
  readonly from: Date;
  readonly to: Date;
  /** Bars per day for short periods, per week for a year. */
  readonly bucket: "day" | "week";
}

export function periodRange(period: InsightPeriod, now: Date): PeriodRange {
  return {
    from: new Date(now.getTime() - PERIOD_DAYS[period] * DAY_MS),
    to: now,
    bucket: period === "12m" ? "week" : "day",
  };
}

/** The Resumen indicators as the database counts them (one SQL function). */
export interface InsightSummary {
  readonly customersTotal: number;
  readonly customersNew: number;
  readonly cardsApple: number;
  readonly cardsGoogle: number;
  readonly stampsGiven: number;
  readonly manualAdjustments: number;
  readonly rewardsRedeemed: number;
  readonly activeCards30d: number;
  readonly stampedCards: number;
  readonly returningCards: number;
}

/** Share of the cards stamped in the period that came back at least once more; null if none. */
export function returnRate(
  summary: Pick<InsightSummary, "stampedCards" | "returningCards">,
): number | null {
  return summary.stampedCards === 0 ? null : summary.returningCards / summary.stampedCards;
}
