import type { Branch } from "../branch/branch";
import type { Business } from "../business/business";
import type { Card, CardIssued } from "../card/card";
import type { JoinCode } from "../customer/enrollment";
import type { Customer } from "../customer/customer";
import type { Program } from "../program/program";

/** What the public sign-up page may know about a branch: no owner data, no other branches. */
export interface SignupBranch {
  readonly business: Pick<Business, "id" | "name" | "logoPath" | "brandPrimary" | "brandSecondary">;
  readonly branch: Pick<Branch, "id" | "businessId" | "name" | "address">;
  /** False while the business is suspended: the page shows a neutral message (Fase 6). */
  readonly available: boolean;
  /** The branch's active program, or null when it has none (always null when unavailable). */
  readonly program: Program | null;
}

export interface Enrollment {
  readonly customer: Customer;
  readonly card: Card;
  readonly event: CardIssued;
}

/**
 * Anonymous sign-up (CLAUDE.md §2.7). `enroll` stores customer, card and event atomically, or
 * answers "existing" without writing anything when the email is already a customer of the branch,
 * or "program_unavailable" when the program stopped being active since the page was loaded.
 */
export interface EnrollmentRepository {
  findSignupBranch(joinCode: JoinCode): Promise<SignupBranch | null>;
  enroll(enrollment: Enrollment): Promise<"issued" | "existing" | "program_unavailable">;
}
