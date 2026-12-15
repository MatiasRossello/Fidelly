import "server-only";
import { getDatabase } from "@fidelly/db";
import { env } from "@/env";

/**
 * Pooled connection (Supabase pooler, transaction mode in the cloud). Never query it directly:
 * go through `withRls` with the verified claims of the signed-in user (CLAUDE.md §6.2).
 */
export function database() {
  return getDatabase(env.DATABASE_URL);
}
