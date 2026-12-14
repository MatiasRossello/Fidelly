import "server-only";
import { sql } from "drizzle-orm";
import type { Transaction } from "../client";

/**
 * Whether the current user is a platform superadmin with a 2FA (aal2) session.
 * Delegates to `private.is_platform_admin()`, the same check RLS uses (CLAUDE.md §6.3).
 */
export async function isPlatformAdmin(tx: Transaction): Promise<boolean> {
  const rows = await tx.execute<{ is_admin: boolean }>(
    sql`select private.is_platform_admin() as is_admin`,
  );
  return rows[0]?.is_admin === true;
}
