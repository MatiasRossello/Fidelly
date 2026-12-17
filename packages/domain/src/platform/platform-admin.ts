import { z } from "zod";
import type { BusinessStatus } from "../business/business";
import { businessStatuses } from "../business/business";
import type { JobQueue } from "../ports/infrastructure";
import type { PlatformAdminRepository } from "../ports/platform-admin-repository";
import { domainError, type DomainError } from "../shared/errors";
import { businessIdSchema, type BusinessId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";

/**
 * Superadmin of the platform (FASES.md, Fase 6; ADR 0012). It operates businesses (suspend,
 * reactivate) and background jobs, and never acts as a business: there is no "sign in as".
 */

/** Jobs a superadmin may enqueue again: the payload of their failure is the event data. */
export const retryableJobs = ["wallet/sync-card", "campaign/deliver"] as const;
export type RetryableJob = (typeof retryableJobs)[number];

function isRetryableJob(job: string): job is RetryableJob {
  return (retryableJobs as readonly string[]).includes(job);
}

/** Why a business is suspended or reactivated: kept in the audit trail. */
export const statusReasonSchema = z.string().trim().min(3).max(300);

export const setBusinessStatusSchema = z.object({
  businessId: businessIdSchema,
  status: z.enum(businessStatuses),
  reason: statusReasonSchema,
});

export const jobFailureIdSchema = z.coerce.number().int().positive();

export interface StatusChange {
  readonly businessId: BusinessId;
  readonly before: { readonly status: BusinessStatus };
  readonly after: { readonly status: BusinessStatus; readonly reason: string };
  /** False when the business already had that status: nothing was written. */
  readonly changed: boolean;
}

export type SetBusinessStatusError = DomainError<"invalid_status_change" | "business_not_found">;

/** Suspends or reactivates a business. A suspended business cannot sign in nor give stamps. */
export async function setBusinessStatus(
  deps: { readonly platform: PlatformAdminRepository },
  input: unknown,
): Promise<Result<StatusChange, SetBusinessStatusError>> {
  const parsed = setBusinessStatusSchema.safeParse(input);
  if (!parsed.success) return err(domainError("invalid_status_change"));
  const { businessId, status, reason } = parsed.data;
  const previous = await deps.platform.setBusinessStatus(businessId, status);
  if (previous === null) return err(domainError("business_not_found"));
  return ok({
    businessId,
    before: { status: previous },
    after: { status, reason },
    changed: previous !== status,
  });
}

export interface RetriedJob {
  readonly failureId: number;
  readonly job: RetryableJob;
  readonly businessId: BusinessId | null;
}

export type RetryJobFailureError = DomainError<"job_failure_not_found" | "job_not_retryable">;

/**
 * Enqueues a failed job again with its original data and marks the failure resolved. Run it in
 * one transaction: if the enqueue fails, the failure stays open.
 */
export async function retryJobFailure(
  deps: { readonly platform: PlatformAdminRepository; readonly jobs: JobQueue },
  input: { readonly failureId: unknown },
): Promise<Result<RetriedJob, RetryJobFailureError>> {
  const id = jobFailureIdSchema.safeParse(input.failureId);
  if (!id.success) return err(domainError("job_failure_not_found"));
  const failure = await deps.platform.findJobFailure(id.data);
  if (!failure || failure.resolvedAt !== null) return err(domainError("job_failure_not_found"));
  if (!isRetryableJob(failure.job) || failure.payload === null) {
    return err(domainError("job_not_retryable"));
  }
  // Resolving first makes a concurrent retry of the same failure lose the race.
  const resolved = await deps.platform.resolveJobFailure(failure.id);
  if (!resolved) return err(domainError("job_failure_not_found"));
  await deps.jobs.enqueue({ name: failure.job, data: failure.payload });
  return ok({ failureId: failure.id, job: failure.job, businessId: failure.businessId });
}
