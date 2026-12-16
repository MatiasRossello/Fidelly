import { z } from "zod";
import { PUBLIC_TOKEN_BYTES, publicTokenSchema, type Card, type CardIssued } from "../card/card";
import type { WalletPlatform } from "../card/card";
import type { EnrollmentRepository, SignupBranch } from "../ports/enrollment-repository";
import type { Clock, IdGenerator, SecureTokens } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import { cardIdSchema, customerIdSchema, eventIdSchema } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import {
  enrollmentFormSchema,
  isPlausibleBirthDate,
  MARKETING_TEXT_VERSION,
  PRIVACY_TEXT_VERSION,
  type Customer,
} from "./customer";

/** Code in the branch's public sign-up link and QR: 10 characters of base32 (lower case). */
export const joinCodeSchema = z
  .string()
  .regex(/^[a-z2-7]{10}$/)
  .brand<"JoinCode">();
export type JoinCode = z.infer<typeof joinCodeSchema>;

export type EnrollmentError = DomainError<
  "branch_not_found" | "no_active_program" | "invalid_customer"
>;

/**
 * "issued": a new card, whose pass the customer adds now. "existing": the email is already a
 * customer of the branch; nothing was written and no pass is issued (CLAUDE.md §2.7).
 */
export type EnrollmentOutcome =
  | {
      readonly kind: "issued";
      readonly card: Card;
      readonly customer: Customer;
      readonly signup: SignupBranch;
    }
  | { readonly kind: "existing" };

export interface EnrollCustomerDeps {
  readonly enrollment: EnrollmentRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly tokens: SecureTokens;
}

export interface EnrollCustomerInput {
  readonly joinCode: string;
  readonly form: unknown;
  /** Wallet offered to this device (from its User-Agent); null on a computer. */
  readonly platform: WalletPlatform | null;
}

/** The sign-up page of a branch, or null when the code matches no branch. */
export async function findSignupBranch(
  enrollment: EnrollmentRepository,
  joinCode: string,
): Promise<SignupBranch | null> {
  const code = joinCodeSchema.safeParse(joinCode);
  return code.success ? enrollment.findSignupBranch(code.data) : null;
}

/** Public sign-up from the branch's QR or link (CLAUDE.md §2.7). */
export async function enrollCustomer(
  deps: EnrollCustomerDeps,
  input: EnrollCustomerInput,
): Promise<Result<EnrollmentOutcome, EnrollmentError>> {
  const signup = await findSignupBranch(deps.enrollment, input.joinCode);
  if (!signup) return err(domainError("branch_not_found"));
  const program = signup.program;
  if (program?.status !== "active") return err(domainError("no_active_program"));

  const form = enrollmentFormSchema.safeParse(input.form);
  const now = deps.clock.now();
  if (!form.success || !isPlausibleBirthDate(form.data.birthDate, now)) {
    return err(domainError("invalid_customer"));
  }

  const customer: Customer = {
    id: customerIdSchema.parse(deps.ids.uuid()),
    businessId: signup.branch.businessId,
    branchId: signup.branch.id,
    firstName: form.data.firstName,
    lastName: form.data.lastName,
    email: form.data.email,
    birthDate: form.data.birthDate,
    privacyAcceptedAt: now,
    privacyTextVersion: PRIVACY_TEXT_VERSION,
    marketingConsentAt: form.data.marketingConsent ? now : null,
    marketingTextVersion: form.data.marketingConsent ? MARKETING_TEXT_VERSION : null,
    createdAt: now,
  };
  const card: Card = {
    id: cardIdSchema.parse(deps.ids.uuid()),
    businessId: customer.businessId,
    branchId: customer.branchId,
    programId: program.id,
    customerId: customer.id,
    publicToken: publicTokenSchema.parse(deps.tokens.random(PUBLIC_TOKEN_BYTES)),
    stamps: 0,
    cycle: 1,
    status: "in_progress",
    platform: input.platform,
    createdAt: now,
  };
  const event: CardIssued = {
    id: eventIdSchema.parse(deps.ids.uuid()),
    type: "CardIssued",
    businessId: card.businessId,
    occurredAt: now,
    payload: {
      cardId: card.id,
      programId: card.programId,
      branchId: card.branchId,
      platform: card.platform,
    },
  };

  const stored = await deps.enrollment.enroll({ customer, card, event });
  if (stored === "program_unavailable") return err(domainError("no_active_program"));
  return ok(
    stored === "existing" ? { kind: "existing" } : { kind: "issued", card, customer, signup },
  );
}

/**
 * What the customer sees after sending the form. [SUPUESTO] (decided 2026-12-15): the same text
 * ("Revisá tu wallet") for a new and an existing email; only a new card brings the button to add
 * it. The button's presence tells that an email is new; Turnstile and rate limits make probing
 * costly, and nobody gets someone else's card. Changing this policy means changing only this.
 */
export function presentEnrollment(outcome: EnrollmentOutcome): {
  readonly message: "check_wallet";
  readonly newCard: Card | null;
} {
  return { message: "check_wallet", newCard: outcome.kind === "issued" ? outcome.card : null };
}
