import "server-only";
import { DrizzleBusinessRepository, getDatabase, isPlatformAdmin, withRls } from "@fidelly/db";
import {
  registerBusiness,
  userIdSchema,
  type Business,
  type Clock,
  type IdGenerator,
  type Locale,
} from "@fidelly/domain";
import { env } from "@/env";
import type { SessionClaims } from "@/server/auth/session";
import type { RequestContext } from "@/server/request-context";

const clock: Clock = { now: () => new Date() };
const ids: IdGenerator = { uuid: () => crypto.randomUUID() };

function database() {
  return getDatabase(env.DATABASE_URL);
}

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
  input: { businessName: string; locale: Locale; emailVerified: boolean },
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
