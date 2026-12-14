import "server-only";
import { createSafeActionClient } from "next-safe-action";
import { z } from "zod";
import { getSessionClaims } from "@/server/auth/session";
import { logger } from "@/server/logger";
import { rateLimits } from "@/server/rate-limit";
import { getRequestContext } from "@/server/request-context";
import { createSupabaseServerClient } from "@/server/supabase/server";

/**
 * Error codes an action may return to the client. The UI translates them; the server never
 * sends raw error messages, so nothing reveals whether an email exists (CLAUDE.md §6.3).
 */
export const actionErrorCodes = [
  "generic",
  "rate_limited",
  "invalid_credentials",
  "unauthenticated",
  "invalid_code",
  "weak_password",
  "invalid_business_name",
  "link_expired",
] as const;
export type ActionErrorCode = (typeof actionErrorCodes)[number];

/** Expected failure: carries a code the client can show. */
export class ActionError extends Error {
  constructor(readonly code: ActionErrorCode) {
    super(code);
    this.name = "ActionError";
  }
}

const baseClient = createSafeActionClient({
  defineMetadataSchema: () => z.object({ action: z.string().regex(/^[a-z]+(\.[a-z-]+)+$/) }),
  defaultValidationErrorsShape: "flattened",
  handleServerError(error, { metadata }): ActionErrorCode {
    if (error instanceof ActionError) return error.code;
    logger.error("action.failed", error, { action: metadata.action });
    return "generic";
  },
});

/**
 * Unauthenticated actions (login, sign-up, password reset) only: Zod validation plus a
 * mandatory rate limit per IP and action (ADR 0004).
 */
export const publicAction = baseClient.use(async ({ next, metadata }) => {
  const request = await getRequestContext();
  const decision = await rateLimits.publicIp.limit(`${metadata.action}:${request.ip ?? "unknown"}`);
  if (!decision.allowed) throw new ActionError("rate_limited");
  const supabase = await createSupabaseServerClient();
  return next({ ctx: { request, supabase } });
});

/**
 * Signed-in user who may not have a business yet (onboarding, 2FA, password): verified
 * session plus a rate limit per user and action. Business actions use `authedAction` (task 8).
 */
export const userAction = baseClient.use(async ({ next, metadata }) => {
  const supabase = await createSupabaseServerClient();
  const claims = await getSessionClaims(supabase);
  if (!claims) throw new ActionError("unauthenticated");
  const decision = await rateLimits.user.limit(`${metadata.action}:${claims.sub}`);
  if (!decision.allowed) throw new ActionError("rate_limited");
  const request = await getRequestContext();
  return next({ ctx: { request, supabase, claims } });
});
