import { describe, expect, it } from "vitest";
import { ALWAYS_CLOSED, isOpenAt, localDateOf, localTimeIn, type WeeklyHours } from "../src";

const BUENOS_AIRES = "America/Argentina/Buenos_Aires"; // UTC-3, no daylight saving

/** Monday to Friday 09–13 and 17–21 (split schedule), Saturday 10–24, Sunday closed. */
const hours: WeeklyHours = [
  ...Array.from({ length: 5 }, () => [
    { opens: "09:00", closes: "13:00" },
    { opens: "17:00", closes: "21:00" },
  ]),
  [{ opens: "10:00", closes: "24:00" }],
  [],
];

// 2026-12-14 is a Monday.
const at = (iso: string) => new Date(iso);

describe("localTimeIn", () => {
  it("reads the branch clock, not UTC", () => {
    expect(localTimeIn(BUENOS_AIRES, at("2026-12-15T02:30:00Z"))).toEqual({
      year: 2026,
      month: 12,
      day: 14,
      weekday: 0,
      minutes: 23 * 60 + 30,
    });
  });

  it("gives the local calendar date", () => {
    expect(localDateOf(localTimeIn(BUENOS_AIRES, at("2026-12-15T02:30:00Z")))).toBe("2026-12-14");
  });
});

describe("isOpenAt", () => {
  it("is open inside a range and closed in the split-schedule gap", () => {
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-14T12:00:00Z"))).toBe(true); // 09:00
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-14T15:59:00Z"))).toBe(true); // 12:59
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-14T16:00:00Z"))).toBe(false); // 13:00
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-14T20:00:00Z"))).toBe(true); // 17:00
  });

  it("is closed before opening and on closed days", () => {
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-14T11:59:00Z"))).toBe(false); // 08:59
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-20T15:00:00Z"))).toBe(false); // Sunday
    expect(isOpenAt(ALWAYS_CLOSED, BUENOS_AIRES, at("2026-12-14T15:00:00Z"))).toBe(false);
  });

  it("uses the local weekday when UTC is already the next day", () => {
    // Saturday 23:30 local is Sunday 02:30 UTC: open until 24:00, then Sunday is closed.
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-20T02:30:00Z"))).toBe(true);
    expect(isOpenAt(hours, BUENOS_AIRES, at("2026-12-20T03:00:00Z"))).toBe(false);
  });
});
