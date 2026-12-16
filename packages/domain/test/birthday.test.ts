import { describe, expect, it } from "vitest";
import {
  benefitExpiry,
  birthdaysCelebratedOn,
  branchIdSchema,
  businessIdSchema,
  grantBirthdayBenefits,
  isBenefitAvailable,
  isLeapYear,
  type BirthdayGrant,
  type BirthdayRepository,
} from "../src";

const businessId = businessIdSchema.parse("00000000-0000-4000-8000-000000000001");
const branchId = branchIdSchema.parse("00000000-0000-4000-8000-000000000002");
const BUENOS_AIRES = "America/Argentina/Buenos_Aires"; // UTC-3

class RecordingBirthdays implements BirthdayRepository {
  readonly grants: BirthdayGrant[] = [];
  branchesWithBirthdays() {
    return Promise.resolve([{ businessId, branchId, timeZone: BUENOS_AIRES }]);
  }
  grant(request: BirthdayGrant) {
    this.grants.push(request);
    return Promise.resolve(1);
  }
}

async function runAt(iso: string) {
  const birthdays = new RecordingBirthdays();
  const granted = await grantBirthdayBenefits({ birthdays, clock: { now: () => new Date(iso) } });
  return { granted, grants: birthdays.grants };
}

describe("birthdaysCelebratedOn", () => {
  it("is the same day and month", () => {
    expect(birthdaysCelebratedOn({ year: 2026, month: 12, day: 16 })).toEqual(["12-16"]);
  });

  it("moves 29/02 to 28/02 in a year without 29/02", () => {
    expect(isLeapYear(2027)).toBe(false);
    expect(birthdaysCelebratedOn({ year: 2027, month: 2, day: 28 })).toEqual(["02-28", "02-29"]);
  });

  it("keeps 29/02 on its own day in leap years", () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(birthdaysCelebratedOn({ year: 2028, month: 2, day: 28 })).toEqual(["02-28"]);
    expect(birthdaysCelebratedOn({ year: 2028, month: 2, day: 29 })).toEqual(["02-29"]);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });
});

describe("grantBirthdayBenefits", () => {
  it("does nothing before 10:00 on the branch clock", async () => {
    // 09:59 in Buenos Aires.
    expect(await runAt("2026-12-16T12:59:00.000Z")).toEqual({ granted: 0, grants: [] });
  });

  it("grants at 10:00 local with the local date and year", async () => {
    const { granted, grants } = await runAt("2026-12-16T13:00:00.000Z");
    expect(granted).toBe(1);
    expect(grants).toEqual([
      {
        businessId,
        branchId,
        year: 2026,
        localDate: "2026-12-16",
        birthdays: ["12-16"],
        grantedAt: new Date("2026-12-16T13:00:00.000Z"),
      },
    ]);
  });

  it("grants those born on 29/02 on 28/02 of 2027", async () => {
    const { grants } = await runAt("2027-02-28T13:00:00.000Z");
    expect(grants[0]).toMatchObject({ localDate: "2027-02-28", birthdays: ["02-28", "02-29"] });
  });

  it("uses the local date late at night, when UTC is already the next day", async () => {
    // 23:30 on 16/12 in Buenos Aires is 02:30 on 17/12 UTC.
    const { grants } = await runAt("2026-12-17T02:30:00.000Z");
    expect(grants[0]).toMatchObject({ localDate: "2026-12-16", birthdays: ["12-16"] });
  });
});

describe("benefit availability", () => {
  const grantedAt = new Date("2026-12-16T13:00:00.000Z");
  const expiresAt = benefitExpiry(grantedAt, 7);

  it("lasts the configured days", () => {
    expect(expiresAt).toEqual(new Date("2026-12-23T13:00:00.000Z"));
  });

  it("is usable once and only before it expires", () => {
    expect(isBenefitAvailable({ expiresAt, redeemedAt: null }, grantedAt)).toBe(true);
    expect(isBenefitAvailable({ expiresAt, redeemedAt: null }, expiresAt)).toBe(false);
    expect(isBenefitAvailable({ expiresAt, redeemedAt: grantedAt }, grantedAt)).toBe(false);
  });
});
