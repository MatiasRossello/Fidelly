import "server-only";
import {
  customerProfile,
  DrizzleBranchRepository,
  DrizzleProgramRepository,
  DrizzleTagRepository,
  insightBranches,
  insightHeatmap,
  insightSeries,
  insightSummary,
  listAuditLog,
  listCampaigns,
  listCustomers,
  withRls,
  type AuditLogFilters,
} from "@fidelly/db";
import {
  branchIdSchema,
  customerIdSchema,
  groupDays,
  periodRange,
  previousRange,
  seriesStep,
  programIdSchema,
  type Business,
  type CustomerFilters,
  type InsightPeriod,
} from "@fidelly/domain";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";
import { clock } from "@/server/runtime";
import type { SessionClaims } from "@/server/auth/session";
import { database } from "@/server/db";

/** Reads for the panel pages, always as the signed-in owner under RLS (CLAUDE.md §6.2). */
export interface Owner {
  readonly claims: SessionClaims;
  readonly business: Business;
}

export function loadBranches(owner: Owner) {
  return withRls(database(), owner.claims, (tx) =>
    new DrizzleBranchRepository(tx).listByBusiness(owner.business.id),
  );
}

/** The branch, or null when the id is malformed, unknown, archived or of another business. */
export async function loadBranch(owner: Owner, rawId: string) {
  const id = branchIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const branch = await withRls(database(), owner.claims, (tx) =>
    new DrizzleBranchRepository(tx).findById(id.data),
  );
  return branch?.businessId === owner.business.id ? branch : null;
}

export function loadPrograms(owner: Owner) {
  return withRls(database(), owner.claims, (tx) =>
    new DrizzleProgramRepository(tx).listByBusiness(owner.business.id),
  );
}

export async function loadProgram(owner: Owner, rawId: string) {
  const id = programIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const program = await withRls(database(), owner.claims, (tx) =>
    new DrizzleProgramRepository(tx).findById(id.data),
  );
  return program?.businessId === owner.business.id ? program : null;
}

export function loadAuditLog(owner: Owner, filters: AuditLogFilters) {
  return withRls(database(), owner.claims, (tx) => listAuditLog(tx, owner.business.id, filters));
}

/** One page of the customers table, filtered, sorted and paginated in the database. */
export function loadCustomers(owner: Owner, filters: CustomerFilters) {
  return withRls(database(), owner.claims, (tx) => listCustomers(tx, filters));
}

export function loadCampaigns(owner: Owner) {
  return withRls(database(), owner.claims, (tx) => listCampaigns(tx, owner.business.id));
}

export function loadTags(owner: Owner) {
  return withRls(database(), owner.claims, (tx) =>
    new DrizzleTagRepository(tx).list(owner.business.id),
  );
}

/** The customer page, or null when the id is malformed, unknown or of another business. */
export async function loadCustomer(owner: Owner, rawId: string) {
  const id = customerIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const profile = await withRls(database(), owner.claims, (tx) => customerProfile(tx, id.data));
  return profile?.businessId === owner.business.id ? profile : null;
}

/** What Resumen and Analíticas count for a period, for one branch or all of them. */
async function insightQuery(
  owner: Owner,
  scope: { readonly period: InsightPeriod; readonly branchId: string | null },
) {
  const branches = await loadBranches(owner);
  const branch = branches.find((candidate) => candidate.id === scope.branchId) ?? null;
  // Days and hours are counted in the branch's time zone (or the panel's, for every branch).
  const query = {
    range: periodRange(scope.period, clock.now()),
    branchId: branch?.id ?? null,
    timeZone: branch?.timezone ?? PANEL_TIMEZONE,
  };
  return { branches, branch, query };
}

/** Resumen: the indicators and the stamps over the period. */
export async function loadInsights(
  owner: Owner,
  scope: { readonly period: InsightPeriod; readonly branchId: string | null },
) {
  const { branches, branch, query } = await insightQuery(owner, scope);
  return withRls(database(), owner.claims, async (tx) => ({
    branches,
    branch,
    range: query.range,
    timeZone: query.timeZone,
    summary: await insightSummary(tx, query),
    series: await insightSeries(tx, query),
  }));
}

/** Analíticas: the period next to the one before, by day, week or month, and its busy times. */
export async function loadAnalytics(
  owner: Owner,
  scope: { readonly period: InsightPeriod; readonly branchId: string | null },
) {
  const { branches, branch, query } = await insightQuery(owner, scope);
  const step = seriesStep(scope.period);
  // Always counted by day: weeks and months are whole days added up.
  const byDay = { ...query, range: { ...query.range, bucket: "day" as const } };
  return withRls(database(), owner.claims, async (tx) => ({
    branches,
    branch,
    step,
    summary: await insightSummary(tx, query),
    before: await insightSummary(tx, { ...query, range: previousRange(query.range) }),
    series: groupDays(await insightSeries(tx, byDay), step),
    heatmap: await insightHeatmap(tx, query),
    comparison: branches.length > 1 ? await insightBranches(tx, query.range) : [],
  }));
}
