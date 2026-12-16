import type { WalletPlatform } from "../card/card";
import type { BirthdayRepository } from "../ports/birthday-repository";
import type { Clock } from "../ports/infrastructure";
import type { DomainEvent } from "../shared/events";
import type { BranchId, BusinessId, CardId } from "../shared/ids";
import { localDateOf, localTimeIn, type LocalTime } from "../shared/local-time";

/** The benefit arrives at 10:00 on the branch's clock (CLAUDE.md §2.4). */
export const BIRTHDAY_GRANT_MINUTES = 10 * 60;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Birthdays ("MM-DD") celebrated on this local date. Someone born on 29/02 celebrates on 28/02
 * in years without a 29/02 (§2.4).
 */
export function birthdaysCelebratedOn(date: Pick<LocalTime, "year" | "month" | "day">): string[] {
  const pad = (value: number) => String(value).padStart(2, "0");
  const key = `${pad(date.month)}-${pad(date.day)}`;
  return key === "02-28" && !isLeapYear(date.year) ? [key, "02-29"] : [key];
}

/**
 * From 10:00 local onwards. A later run on the same day still grants (a missed run catches up);
 * one benefit per card and year keeps it idempotent.
 */
export function isGrantTime(local: Pick<LocalTime, "minutes">): boolean {
  return local.minutes >= BIRTHDAY_GRANT_MINUTES;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The benefit lasts the program's configured days from the moment it is granted (§2.4). */
export function benefitExpiry(grantedAt: Date, validDays: number): Date {
  return new Date(grantedAt.getTime() + validDays * DAY_MS);
}

/** A benefit is usable once, before it expires. */
export function isBenefitAvailable(
  benefit: { readonly expiresAt: Date; readonly redeemedAt: Date | null },
  now: Date,
): boolean {
  return benefit.redeemedAt === null && now.getTime() < benefit.expiresAt.getTime();
}

interface BenefitPayload {
  readonly cardId: CardId;
  readonly platform: WalletPlatform | null;
}
export type BirthdayBenefitGranted = DomainEvent<
  "BirthdayBenefitGranted",
  BenefitPayload & { readonly expiresAt: string }
>;
export type BirthdayBenefitRedeemed = DomainEvent<"BirthdayBenefitRedeemed", BenefitPayload>;

/** A branch whose cards may carry a birthday benefit, with its clock. */
export interface BirthdayBranch {
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly timeZone: string;
}

export interface GrantBirthdaysDeps {
  readonly birthdays: BirthdayRepository;
  readonly clock: Clock;
}

/**
 * Daily birthday run (§2.4), safe to call as often as wanted: grants in every branch where it is
 * already 10:00 or later, to the cards whose program has the benefit on and whose customer
 * celebrates today. Returns how many benefits were new.
 */
export async function grantBirthdayBenefits(deps: GrantBirthdaysDeps): Promise<number> {
  const now = deps.clock.now();
  let granted = 0;
  for (const branch of await deps.birthdays.branchesWithBirthdays()) {
    const local = localTimeIn(branch.timeZone, now);
    if (!isGrantTime(local)) continue;
    granted += await deps.birthdays.grant({
      businessId: branch.businessId,
      branchId: branch.branchId,
      year: local.year,
      localDate: localDateOf(local),
      birthdays: birthdaysCelebratedOn(local),
      grantedAt: now,
    });
  }
  return granted;
}
