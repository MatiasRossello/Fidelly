import "server-only";
import { sql } from "drizzle-orm";
import type { Database, Transaction } from "./client";

/**
 * Runs `work` as Supabase's `service_role` (bypasses RLS). Only for background jobs and the
 * Apple web service: the lint boundaries block this module everywhere else (CLAUDE.md §6.2).
 * Uses the service_role role instead of the connection's role, so it keeps that role's
 * restrictions (for example, the audit log stays append-only).
 */
export async function withServiceRole<T>(
  database: Database,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return database.transaction(async (tx) => {
    await tx.execute(sql`select set_config('role', 'service_role', true)`);
    return work(tx);
  });
}
