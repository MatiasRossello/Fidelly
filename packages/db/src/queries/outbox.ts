import "server-only";
import { and, asc, inArray, isNull, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { jobFailures, outboxEvents } from "../schema";

export interface OutboxEvent {
  readonly id: string;
  readonly businessId: string;
  readonly type: string;
  readonly payload: unknown;
}

/**
 * Pending events of the given types, oldest first, locked for this transaction. SKIP LOCKED lets
 * two dispatchers run at once without taking the same events (CLAUDE.md §4.3). service_role only.
 */
export async function claimPendingEvents(
  tx: Transaction,
  types: readonly string[],
  limit: number,
): Promise<readonly OutboxEvent[]> {
  return tx
    .select({
      id: outboxEvents.id,
      businessId: outboxEvents.businessId,
      type: outboxEvents.type,
      payload: outboxEvents.payload,
    })
    .from(outboxEvents)
    .where(and(isNull(outboxEvents.processedAt), inArray(outboxEvents.type, [...types])))
    .orderBy(asc(outboxEvents.occurredAt))
    .limit(limit)
    .for("update", { skipLocked: true });
}

export async function markEventsProcessed(
  tx: Transaction,
  ids: readonly string[],
  at: Date,
): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .update(outboxEvents)
    .set({ processedAt: at, attempts: sql`${outboxEvents.attempts} + 1` })
    .where(inArray(outboxEvents.id, [...ids]));
}

/** A job that ran out of retries: visible to the superadmin (CLAUDE.md §4.3). */
export async function recordJobFailure(
  tx: Transaction,
  failure: {
    readonly businessId: string | null;
    readonly job: string;
    readonly payload: unknown;
    readonly error: string;
    readonly attempts: number;
  },
): Promise<void> {
  await tx.insert(jobFailures).values({ ...failure, error: failure.error.slice(0, 2000) });
}
