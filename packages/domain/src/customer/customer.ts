import { z } from "zod";
import type { BranchId, BusinessId, CustomerId } from "../shared/ids";

/**
 * Version of the privacy policy and of the marketing consent text the customer accepts. Stored
 * with each acceptance (CLAUDE.md §6.9): bump it whenever either text changes.
 */
export const PRIVACY_TEXT_VERSION = "2026-12-15";
export const MARKETING_TEXT_VERSION = "2026-12-15";

export const PERSON_NAME_MAX = 60;
export const EMAIL_MAX = 254;
export const MAX_CUSTOMER_AGE_YEARS = 120;

const personNameSchema = z.string().trim().normalize().min(1).max(PERSON_NAME_MAX);

/**
 * What the customer types in the sign-up form (CLAUDE.md §2.7). Parsing its own output gives the
 * same value, so the action wrapper and the use case can both parse it.
 */
export const enrollmentFormSchema = z.object({
  firstName: personNameSchema,
  lastName: personNameSchema,
  // Lower-cased before validating: the email is unique per branch regardless of case.
  email: z.string().trim().toLowerCase().pipe(z.email().max(EMAIL_MAX)),
  birthDate: z.iso.date(),
  privacyAccepted: z.literal(true),
  // Separate, unticked by default (CLAUDE.md §2.7).
  marketingConsent: z.boolean(),
});
export type EnrollmentForm = z.infer<typeof enrollmentFormSchema>;

export interface Customer {
  readonly id: CustomerId;
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  /** ISO date (YYYY-MM-DD). */
  readonly birthDate: string;
  readonly privacyAcceptedAt: Date;
  readonly privacyTextVersion: string;
  readonly marketingConsentAt: Date | null;
  readonly marketingTextVersion: string | null;
  readonly createdAt: Date;
}

/** A birth date in the past and at most MAX_CUSTOMER_AGE_YEARS ago (dates compared in UTC). */
export function isPlausibleBirthDate(birthDate: string, now: Date): boolean {
  const today = now.toISOString().slice(0, 10);
  const oldest = `${String(now.getUTCFullYear() - MAX_CUSTOMER_AGE_YEARS).padStart(4, "0")}${today.slice(4)}`;
  return birthDate <= today && birthDate >= oldest;
}
