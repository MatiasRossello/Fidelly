import "server-only";
import {
  businessCategorySchema,
  businessIdSchema,
  businessStatuses,
  type AdminBusinessDetail,
  type AdminBusinessRow,
  type AuditLogRow,
  type BusinessId,
  type BusinessStatus,
  type JobFailure,
  type Page,
  type PlatformAdminRepository,
  type PlatformMetrics,
} from "@fidelly/domain";
import { and, desc, eq, isNotNull, isNull, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "../client";
import { auditLog, businesses, jobFailures } from "../schema";

const count = z.coerce.number().int().nonnegative();
const status = z.enum(businessStatuses);
const category = businessCategorySchema.nullable().catch(null);

const metricsSchema = z.object({
  businesses_active: count,
  businesses_suspended: count,
  branches: count,
  cards_apple: count,
  cards_google: count,
  stamps_30d: count,
  redemptions_30d: count,
  open_failures: count,
});

const businessDetailSchema = z.object({
  id: businessIdSchema,
  name: z.string(),
  category: z.string().nullable(),
  status,
  created_at: z.coerce.date(),
  branches: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      province: z.string(),
      created_at: z.coerce.date(),
      has_active_program: z.boolean(),
      cards: count,
    }),
  ),
});

/**
 * Superadmin queries (Fase 6, ADR 0012). Runs inside `withRls` with the superadmin's claims:
 * the cross-business reads go through security definer functions that refuse anyone else, and
 * job_failures and audit_log are read under their superadmin RLS policies.
 */
export class DrizzlePlatformAdminRepository implements PlatformAdminRepository {
  constructor(private readonly tx: Transaction) {}

  async metrics(): Promise<PlatformMetrics> {
    const rows = await this.tx.execute<{ metrics: unknown }>(
      sql`select public.admin_platform_metrics() as metrics`,
    );
    const m = metricsSchema.parse(rows[0]?.metrics);
    return {
      businessesActive: m.businesses_active,
      businessesSuspended: m.businesses_suspended,
      branches: m.branches,
      cardsApple: m.cards_apple,
      cardsGoogle: m.cards_google,
      stamps30d: m.stamps_30d,
      redemptions30d: m.redemptions_30d,
      openFailures: m.open_failures,
    };
  }

  async listBusinesses(filter: {
    readonly search: string | null;
    readonly status: BusinessStatus | null;
    readonly limit: number;
    readonly offset: number;
  }): Promise<Page<AdminBusinessRow>> {
    const rows = await this.tx.execute(
      sql`select * from public.admin_businesses(${filter.search}, ${filter.status}::public.business_status, ${filter.limit}, ${filter.offset})`,
    );
    const parsed = rows.map((row) =>
      z
        .object({
          id: businessIdSchema,
          name: z.string(),
          category: z.string().nullable(),
          status,
          created_at: z.coerce.date(),
          branches: count,
          cards: count,
          total: count,
        })
        .parse(row),
    );
    return {
      total: parsed[0]?.total ?? 0,
      rows: parsed.map((row) => ({
        id: row.id,
        name: row.name,
        category: category.parse(row.category),
        status: row.status,
        createdAt: row.created_at,
        branches: row.branches,
        cards: row.cards,
      })),
    };
  }

  async findBusiness(id: BusinessId): Promise<AdminBusinessDetail | null> {
    const rows = await this.tx.execute<{ business: unknown }>(
      sql`select public.admin_business(${id}) as business`,
    );
    const raw = rows[0]?.business ?? null;
    if (raw === null) return null;
    const b = businessDetailSchema.parse(raw);
    return {
      id: b.id,
      name: b.name,
      category: category.parse(b.category),
      status: b.status,
      createdAt: b.created_at,
      branches: b.branches.map((branch) => ({
        id: branch.id,
        name: branch.name,
        city: branch.city,
        province: branch.province,
        createdAt: branch.created_at,
        hasActiveProgram: branch.has_active_program,
        cards: branch.cards,
      })),
    };
  }

  async setBusinessStatus(id: BusinessId, next: BusinessStatus): Promise<BusinessStatus | null> {
    const rows = await this.tx.execute<{ previous: string | null }>(
      sql`select public.admin_set_business_status(${id}, ${next}::public.business_status) as previous`,
    );
    const previous = rows[0]?.previous ?? null;
    return previous === null ? null : status.parse(previous);
  }

  async listJobFailures(filter: {
    readonly resolved: boolean;
    readonly limit: number;
  }): Promise<readonly JobFailure[]> {
    const rows = await this.jobFailureQuery(
      filter.resolved ? isNotNull(jobFailures.resolvedAt) : isNull(jobFailures.resolvedAt),
    ).limit(filter.limit);
    return rows.map(toJobFailure);
  }

  async findJobFailure(id: number): Promise<JobFailure | null> {
    const rows = await this.jobFailureQuery(eq(jobFailures.id, id)).limit(1);
    return rows[0] ? toJobFailure(rows[0]) : null;
  }

  async resolveJobFailure(id: number): Promise<boolean> {
    const rows = await this.tx.execute<{ failure: unknown }>(
      sql`select public.admin_resolve_job_failure(${id}) as failure`,
    );
    return (rows[0]?.failure ?? null) !== null;
  }

  async listAuditLog(filter: {
    readonly businessId: BusinessId | null;
    readonly action: string | null;
    readonly beforeId: number | null;
    readonly limit: number;
  }): Promise<readonly AuditLogRow[]> {
    const conditions: SQL[] = [];
    if (filter.businessId) conditions.push(eq(auditLog.businessId, filter.businessId));
    if (filter.action) conditions.push(eq(auditLog.action, filter.action));
    if (filter.beforeId !== null) conditions.push(lt(auditLog.id, filter.beforeId));
    const rows = await this.tx
      .select({
        id: auditLog.id,
        businessId: auditLog.businessId,
        businessName: businesses.name,
        actorKind: auditLog.actorKind,
        action: auditLog.action,
        entity: auditLog.entity,
        entityId: auditLog.entityId,
        createdAt: auditLog.createdAt,
      })
      .from(auditLog)
      .leftJoin(businesses, eq(businesses.id, auditLog.businessId))
      .where(and(...conditions))
      .orderBy(desc(auditLog.id))
      .limit(filter.limit);
    return rows.map((row) => ({
      ...row,
      businessId: row.businessId === null ? null : businessIdSchema.parse(row.businessId),
    }));
  }

  private jobFailureQuery(where: SQL) {
    return this.tx
      .select({
        id: jobFailures.id,
        businessId: jobFailures.businessId,
        businessName: businesses.name,
        job: jobFailures.job,
        payload: jobFailures.payload,
        error: jobFailures.error,
        attempts: jobFailures.attempts,
        failedAt: jobFailures.failedAt,
        resolvedAt: jobFailures.resolvedAt,
      })
      .from(jobFailures)
      .leftJoin(businesses, eq(businesses.id, jobFailures.businessId))
      .where(where)
      .orderBy(desc(jobFailures.failedAt));
  }
}

const payloadSchema = z.record(z.string(), z.unknown()).nullable().catch(null);

function toJobFailure(row: {
  id: number;
  businessId: string | null;
  businessName: string | null;
  job: string;
  payload: unknown;
  error: string;
  attempts: number;
  failedAt: Date;
  resolvedAt: Date | null;
}): JobFailure {
  return {
    ...row,
    businessId: row.businessId === null ? null : businessIdSchema.parse(row.businessId),
    payload: payloadSchema.parse(row.payload),
  };
}
