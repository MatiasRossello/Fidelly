import "server-only";
import { and, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import type { Transaction } from "../client";
import { auditLog } from "../schema";

export interface AuditLogFilters {
  readonly entity?: string;
  readonly action?: string;
  /** Inclusive lower bound (UTC). */
  readonly from?: Date;
  /** Exclusive upper bound (UTC). */
  readonly to?: Date;
  /** Keyset cursor: entries older than this id. */
  readonly before?: number;
}

export interface AuditLogEntry {
  readonly id: number;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string | null;
  readonly before: unknown;
  readonly after: unknown;
  readonly createdAt: Date;
}

export interface AuditLogPage {
  readonly entries: readonly AuditLogEntry[];
  /** Cursor for the next (older) page, or null on the last page. */
  readonly nextCursor: number | null;
}

/**
 * Activity log of one business, newest first (Ajustes → Actividad). Runs under RLS, so a
 * member only ever reads their own business; the business filter keeps the index in use.
 */
export async function listAuditLog(
  tx: Transaction,
  businessId: string,
  filters: AuditLogFilters,
  pageSize = 25,
): Promise<AuditLogPage> {
  const conditions: SQL[] = [eq(auditLog.businessId, businessId)];
  if (filters.entity) conditions.push(eq(auditLog.entity, filters.entity));
  if (filters.action) conditions.push(eq(auditLog.action, filters.action));
  if (filters.from) conditions.push(gte(auditLog.createdAt, filters.from));
  if (filters.to) conditions.push(lt(auditLog.createdAt, filters.to));
  if (filters.before !== undefined) conditions.push(lt(auditLog.id, filters.before));

  const rows = await tx
    .select({
      id: auditLog.id,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      before: auditLog.before,
      after: auditLog.after,
      createdAt: auditLog.createdAt,
    })
    .from(auditLog)
    .where(and(...conditions))
    .orderBy(desc(auditLog.id))
    .limit(pageSize + 1);
  const entries = rows.slice(0, pageSize);
  const last = entries.at(-1);
  return { entries, nextCursor: rows.length > pageSize && last ? last.id : null };
}
