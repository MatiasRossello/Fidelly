import "server-only";
import {
  DrizzleAuditLogger,
  DrizzleBusinessRepository,
  isPlatformAdmin,
  withRls,
  type Transaction,
} from "@fidelly/db";
import { userIdSchema, type Business, type BusinessId, type UserId } from "@fidelly/domain";
import { createSafeActionClient, type MiddlewareResult } from "next-safe-action";
import { z } from "zod";
import { getSessionClaims, sessionStep } from "@/server/auth/session";
import { database } from "@/server/db";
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
  "mfa_required",
  "forbidden",
  "invalid_code",
  "weak_password",
  "invalid_business_name",
  "link_expired",
  // Business rules (packages/domain), shown as is by the forms.
  "not_found",
  "invalid_settings",
  "invalid_birthday",
  "invalid_branch",
  "invalid_program",
  "invalid_coordinates",
  "branch_has_active_program",
  "location_not_confirmed",
  "stamps_locked",
  "invalid_transition",
  "program_archived",
  "image_not_png",
  "image_too_large",
  "image_too_big_dimensions",
  "upload_failed",
  // Public customer sign-up.
  "captcha_failed",
  "unsupported_device",
  "no_active_program",
  "invalid_customer",
  // Cards (scanner and customer page).
  "card_not_active",
  "wallet_not_configured",
  // Customers and tags.
  "tag_exists",
  "too_many_tags",
  "invalid_tag",
  "already_erased",
  // Suspended business (Fase 6): the panel stops, the login explains it.
  "business_suspended",
  "account_suspended",
  // Business awaiting approval (ADR 0015).
  "business_pending",
  // Superadmin.
  "invalid_status_change",
  "job_not_retryable",
] as const;
export type ActionErrorCode = (typeof actionErrorCodes)[number];

function isActionErrorCode(code: string): code is ActionErrorCode {
  return (actionErrorCodes as readonly string[]).includes(code);
}

/**
 * Turns a use case error into the error the form shows. Every "x_not_found" becomes
 * "not_found" (never reveals whether another tenant's id exists). Unknown codes are bugs.
 */
export function failWith(error: { readonly code: string }): never {
  const code = error.code.endsWith("_not_found") ? "not_found" : error.code;
  if (isActionErrorCode(code)) throw new ActionError(code);
  throw new Error(`domain error without an action error code: ${error.code}`);
}

/** Expected failure: carries a code the client can show. */
export class ActionError extends Error {
  constructor(readonly code: ActionErrorCode) {
    super(code);
    this.name = "ActionError";
  }
}

const metadataSchema = z.object({
  /** `area.verb`, e.g. `business.rename`. Also the audit action name and rate-limit key. */
  action: z.string().regex(/^[a-z]+(\.[a-z-]+)+$/),
  /** Present on every action that changes data: the wrapper writes the audit entry. */
  audit: z.object({ entity: z.string().regex(/^[a-z_]+$/) }).optional(),
  /** authedAction only: the counter's higher limit (scanner, stamps, redemptions). */
  limit: z.literal("counter").optional(),
  /** userAction only: allowed while the 2FA step is pending (the 2FA challenge itself). */
  allowPendingMfa: z.literal(true).optional(),
});

const baseClient = createSafeActionClient({
  defineMetadataSchema: () => metadataSchema,
  defaultValidationErrorsShape: "flattened",
  handleServerError(error, { metadata }): ActionErrorCode {
    if (error instanceof ActionError) return error.code;
    logger.error("action.failed", error, { action: metadata.action });
    return "generic";
  },
});

/**
 * Unauthenticated actions (login, sign-up, password reset, customer sign-up) only: Zod validation plus a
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
 * session plus a rate limit per user and action (ADR 0004).
 */
export const userAction = baseClient.use(async ({ next, metadata }) => {
  const supabase = await createSupabaseServerClient();
  const claims = await getSessionClaims(supabase);
  if (!claims) throw new ActionError("unauthenticated");
  if (!metadata.allowPendingMfa) {
    // Password changes, recovery and onboarding need the 2FA step done, like the pages.
    const step = await sessionStep(supabase, claims);
    if (step === "ended") throw new ActionError("unauthenticated");
    if (step === "mfa") throw new ActionError("mfa_required");
  }
  const decision = await rateLimits.user.limit(`${metadata.action}:${claims.sub}`);
  if (!decision.allowed) throw new ActionError("rate_limited");
  const request = await getRequestContext();
  return next({ ctx: { request, supabase, claims } });
});

/** One audited change, reported by the action with `ctx.recordChange`. */
export interface RecordedChange {
  /** Defaults to `metadata.audit.entity`; set it for side effects on other entities. */
  readonly entity?: "business" | "branch" | "program";
  readonly entityId: string | null;
  readonly before: unknown;
  readonly after: unknown;
}

/** Context every authedAction receives. */
export interface AuthedContext {
  readonly request: Awaited<ReturnType<typeof getRequestContext>>;
  readonly supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  readonly claims: NonNullable<Awaited<ReturnType<typeof getSessionClaims>>>;
  readonly userId: UserId;
  readonly business: Business;
  /** RLS transaction shared by the action and its audit entries. */
  readonly tx: Transaction;
  readonly recordChange: (change: RecordedChange) => void;
}

/** Internal signal to roll back the transaction after a failed action; never escapes. */
class RollbackSignal extends Error {
  constructor() {
    super("rollback");
    this.name = "RollbackSignal";
  }
}

/**
 * The only way to write a business action (CLAUDE.md §6.1). In order:
 * 1. verified session (`getClaims`), and the 2FA step if the owner has 2FA on;
 * 2. rate limit per user and action;
 * 3. one RLS transaction (`ctx.tx`) in which the business is resolved from the membership;
 * 4. Zod validation of the input (next-safe-action), then the action;
 * 5. if `metadata.audit` is set, every `ctx.recordChange(...)` becomes an audit_log entry with
 *    IP and user agent, in the same transaction. A failed action rolls everything back.
 */
export const authedAction = baseClient.use(async ({ next, metadata }) => {
  const supabase = await createSupabaseServerClient();
  const claims = await getSessionClaims(supabase);
  if (!claims) throw new ActionError("unauthenticated");
  const step = await sessionStep(supabase, claims);
  if (step === "ended") throw new ActionError("unauthenticated");
  if (step === "mfa") throw new ActionError("mfa_required");

  const limiter = metadata.limit === "counter" ? rateLimits.counter : rateLimits.user;
  const decision = await limiter.limit(`${metadata.action}:${claims.sub}`);
  if (!decision.allowed) throw new ActionError("rate_limited");

  const request = await getRequestContext();
  const userId = userIdSchema.parse(claims.sub);
  const changes: RecordedChange[] = [];
  const recordChange = (change: RecordedChange) => {
    if (!metadata.audit)
      throw new Error(`${metadata.action} records changes without metadata.audit`);
    changes.push(change);
  };

  let outcome: MiddlewareResult<ActionErrorCode, AuthedContext> | undefined;
  try {
    await withRls(database(), claims, async (tx: Transaction) => {
      const business: Business | null = await new DrizzleBusinessRepository(
        tx,
        request,
      ).findByMember(userId);
      if (!business) throw new ActionError("forbidden");
      // The database refuses stamps too; this stops every other change first (Fase 6).
      if (business.status === "suspended") throw new ActionError("business_suspended");

      if (business.status === "pending") throw new ActionError("business_pending");

      const ctx: AuthedContext = { request, supabase, claims, userId, business, tx, recordChange };
      outcome = await next({ ctx });
      // Errors inside the action do not reach us as exceptions: roll back on any failure,
      // keep the work when the action succeeded or redirected.
      const committed = outcome.success || outcome.navigationKind === "redirect";
      if (!committed) throw new RollbackSignal();

      if (metadata.audit) {
        const audit = new DrizzleAuditLogger(tx);
        for (const change of changes) {
          await audit.record({
            businessId: business.id,
            actorId: userId,
            actorKind: "owner",
            action: metadata.action,
            entity: change.entity ?? metadata.audit.entity,
            entityId: change.entityId,
            before: change.before,
            after: change.after,
            ip: request.ip,
            userAgent: request.userAgent,
          });
        }
      }
    });
  } catch (error) {
    if (!(error instanceof RollbackSignal)) throw error;
  }
  if (!outcome) throw new Error("authedAction finished without a result");
  return outcome;
});

/** One audited superadmin change: the affected business, if any, goes in the audit entry. */
export interface AdminRecordedChange {
  readonly businessId: BusinessId | null;
  readonly entityId: string | null;
  readonly before: unknown;
  readonly after: unknown;
}

/** Context every adminAction receives. */
export interface AdminContext {
  readonly request: Awaited<ReturnType<typeof getRequestContext>>;
  readonly claims: NonNullable<Awaited<ReturnType<typeof getSessionClaims>>>;
  readonly userId: UserId;
  /** RLS transaction with the superadmin's claims, shared with the audit entries. */
  readonly tx: Transaction;
  readonly recordChange: (change: AdminRecordedChange) => void;
}

/**
 * Platform superadmin actions (FASES.md, Fase 6; ADR 0012). Same steps as authedAction, but
 * instead of a business membership it demands a 2FA (aal2) session of a platform admin, and
 * the audit entries carry `actor_kind = platform_admin`. Anyone else gets `forbidden`.
 * There is no "act as a business": the superadmin never gets a business context.
 */
export const adminAction = baseClient.use(async ({ next, metadata }) => {
  const supabase = await createSupabaseServerClient();
  const claims = await getSessionClaims(supabase);
  if (!claims) throw new ActionError("unauthenticated");
  if (claims.aal !== "aal2") throw new ActionError("mfa_required");

  const decision = await rateLimits.user.limit(`${metadata.action}:${claims.sub}`);
  if (!decision.allowed) throw new ActionError("rate_limited");

  const request = await getRequestContext();
  const userId = userIdSchema.parse(claims.sub);
  const changes: AdminRecordedChange[] = [];
  const recordChange = (change: AdminRecordedChange) => {
    if (!metadata.audit)
      throw new Error(`${metadata.action} records changes without metadata.audit`);
    changes.push(change);
  };

  let outcome: MiddlewareResult<ActionErrorCode, AdminContext> | undefined;
  try {
    await withRls(database(), claims, async (tx: Transaction) => {
      if (!(await isPlatformAdmin(tx))) throw new ActionError("forbidden");
      outcome = await next({ ctx: { request, claims, userId, tx, recordChange } });
      const committed = outcome.success || outcome.navigationKind === "redirect";
      if (!committed) throw new RollbackSignal();

      if (metadata.audit) {
        const audit = new DrizzleAuditLogger(tx);
        for (const change of changes) {
          await audit.record({
            businessId: change.businessId,
            actorId: userId,
            actorKind: "platform_admin",
            action: metadata.action,
            entity: metadata.audit.entity,
            entityId: change.entityId,
            before: change.before,
            after: change.after,
            ip: request.ip,
            userAgent: request.userAgent,
          });
        }
      }
    });
  } catch (error) {
    if (!(error instanceof RollbackSignal)) throw error;
  }
  if (!outcome) throw new Error("adminAction finished without a result");
  return outcome;
});
