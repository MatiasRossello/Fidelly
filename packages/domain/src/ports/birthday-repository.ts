import type { BirthdayBranch } from "../birthday/birthday";
import type { BranchId, BusinessId } from "../shared/ids";

export interface BirthdayGrant {
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  /** Local year of the birthday: one benefit per card and year. */
  readonly year: number;
  /** Local date, "YYYY-MM-DD". */
  readonly localDate: string;
  /** Birthdays ("MM-DD") celebrated on that date (see birthdaysCelebratedOn). */
  readonly birthdays: readonly string[];
  readonly grantedAt: Date;
}

/**
 * Birthday benefits (CLAUDE.md §2.4), used by the background job (service role).
 * `grant` inserts, in one transaction, a benefit for every card of the branch whose program has
 * the benefit on, whose customer has a birth date celebrated on that day and that is not voided,
 * expiring after the program's valid days (benefitExpiry), plus a BirthdayBenefitGranted outbox
 * event per new benefit. Cards that already have the year's benefit are skipped. Returns how many
 * benefits were new.
 */
export interface BirthdayRepository {
  branchesWithBirthdays(): Promise<readonly BirthdayBranch[]>;
  grant(request: BirthdayGrant): Promise<number>;
}
