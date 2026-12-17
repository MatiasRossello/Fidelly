import "server-only";
import { DrizzlePlatformAdminRepository, withRls } from "@fidelly/db";
import type { PlatformAdminRepository } from "@fidelly/domain";
import type { SessionClaims } from "@/server/auth/session";
import { database } from "@/server/db";

/**
 * Superadmin reads for the /admin pages (Fase 6). Runs with the superadmin's own claims: the
 * database functions refuse anyone without a platform_admins row and a 2FA session.
 */
export function readAsPlatformAdmin<T>(
  claims: SessionClaims,
  read: (platform: PlatformAdminRepository) => Promise<T>,
): Promise<T> {
  return withRls(database(), claims, (tx) => read(new DrizzlePlatformAdminRepository(tx)));
}
