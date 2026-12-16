import "server-only";
import type { InsightSummary, PeriodRange } from "@fidelly/domain";
import { sql } from "drizzle-orm";
import type { Transaction } from "../client";

/*
 * Resumen and Analíticas (CLAUDE.md §7). The counting happens in Postgres functions that run
 * with the owner's rights (security invoker), so RLS keeps each business to its own rows.
 */

interface Scope {
  readonly range: PeriodRange;
  /** null: every branch of the business. */
  readonly branchId: string | null;
  /** IANA zone the days and hours are counted in. */
  readonly timeZone: string;
}

const count = (value: unknown): number => Number(value ?? 0);

export async function insightSummary(tx: Transaction, scope: Scope): Promise<InsightSummary> {
  const [row] = await tx.execute(
    sql`select * from public.insights_summary(${scope.range.from.toISOString()}::timestamptz, ${scope.range.to.toISOString()}::timestamptz, ${scope.branchId}::uuid)`,
  );
  return {
    customersTotal: count(row?.customers_total),
    customersNew: count(row?.customers_new),
    cardsApple: count(row?.cards_apple),
    cardsGoogle: count(row?.cards_google),
    stampsGiven: count(row?.stamps_given),
    manualAdjustments: count(row?.manual_adjustments),
    rewardsRedeemed: count(row?.rewards_redeemed),
    activeCards30d: count(row?.active_cards_30d),
    stampedCards: count(row?.stamped_cards),
    returningCards: count(row?.returning_cards),
  };
}

export interface SeriesPoint {
  /** First day of the bucket (YYYY-MM-DD) in the scope's time zone. */
  readonly bucket: string;
  readonly signups: number;
  readonly stamps: number;
  readonly redemptions: number;
}

export async function insightSeries(tx: Transaction, scope: Scope): Promise<SeriesPoint[]> {
  const rows = await tx.execute(
    sql`select bucket::text as bucket, signups, stamps, redemptions from public.insights_series(${scope.range.from.toISOString()}::timestamptz, ${scope.range.to.toISOString()}::timestamptz, ${scope.range.bucket}, ${scope.timeZone}, ${scope.branchId}::uuid)`,
  );
  return rows.map((row) => ({
    bucket: String(row.bucket),
    signups: count(row.signups),
    stamps: count(row.stamps),
    redemptions: count(row.redemptions),
  }));
}

export interface HeatCell {
  /** ISO weekday: 1 = Monday … 7 = Sunday. */
  readonly weekday: number;
  readonly hour: number;
  readonly stamps: number;
}

export async function insightHeatmap(tx: Transaction, scope: Scope): Promise<HeatCell[]> {
  const rows = await tx.execute(
    sql`select weekday, hour, stamps from public.insights_heatmap(${scope.range.from.toISOString()}::timestamptz, ${scope.range.to.toISOString()}::timestamptz, ${scope.timeZone}, ${scope.branchId}::uuid)`,
  );
  return rows.map((row) => ({
    weekday: count(row.weekday),
    hour: count(row.hour),
    stamps: count(row.stamps),
  }));
}

export interface BranchComparison {
  readonly branchId: string;
  readonly name: string;
  readonly signups: number;
  readonly stamps: number;
  readonly redemptions: number;
}

export async function insightBranches(
  tx: Transaction,
  range: PeriodRange,
): Promise<BranchComparison[]> {
  const rows = await tx.execute(
    sql`select branch_id, name, signups, stamps, redemptions from public.insights_branches(${range.from.toISOString()}::timestamptz, ${range.to.toISOString()}::timestamptz)`,
  );
  return rows.map((row) => ({
    branchId: String(row.branch_id),
    name: String(row.name),
    signups: count(row.signups),
    stamps: count(row.stamps),
    redemptions: count(row.redemptions),
  }));
}
