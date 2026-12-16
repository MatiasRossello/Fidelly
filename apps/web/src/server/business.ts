import "server-only";
import { DrizzleBusinessRepository, isPlatformAdmin, withRls } from "@fidelly/db";
import { registerBusiness, userIdSchema, type Business, type Locale } from "@fidelly/domain";
import type { SessionClaims } from "@/server/auth/session";
import { database } from "@/server/db";
import type { RequestContext } from "@/server/request-context";
import { clock, ids } from "@/server/runtime";

/** The signed-in user's business, read through RLS. */
export async function findBusinessOf(claims: SessionClaims): Promise<Business | null> {
  return withRls(database(), claims, (tx) =>
    new DrizzleBusinessRepository(tx, { ip: null, userAgent: null }).findByMember(
      userIdSchema.parse(claims.sub),
    ),
  );
}

/** Runs the registerBusiness use case in one RLS transaction (CLAUDE.md §4.2). */
export async function registerBusinessFor(
  claims: SessionClaims,
  input: { businessName: string; category: unknown; locale: Locale; emailVerified: boolean },
  request: RequestContext,
) {
  return withRls(database(), claims, (tx) =>
    registerBusiness(
      { businesses: new DrizzleBusinessRepository(tx, request), clock, ids },
      { userId: userIdSchema.parse(claims.sub), ...input },
    ),
  );
}

export async function isPlatformAdminSession(claims: SessionClaims): Promise<boolean> {
  return withRls(database(), claims, (tx) => isPlatformAdmin(tx));
}
