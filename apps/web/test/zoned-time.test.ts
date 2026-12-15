import { describe, expect, it } from "vitest";
import { startOfNextZonedDay, startOfZonedDay } from "../src/lib/zoned-time";

describe("zoned day bounds", () => {
  it("starts an Argentine day at 03:00 UTC", () => {
    expect(startOfZonedDay("2026-12-14", "America/Argentina/Buenos_Aires").toISOString()).toBe(
      "2026-12-14T03:00:00.000Z",
    );
  });

  it("ends a day at the start of the next one, across months", () => {
    expect(startOfNextZonedDay("2026-12-31", "America/Argentina/Buenos_Aires").toISOString()).toBe(
      "2027-01-01T03:00:00.000Z",
    );
  });

  it("follows daylight saving time where the zone has it", () => {
    expect(startOfZonedDay("2026-07-01", "Europe/Madrid").toISOString()).toBe(
      "2026-06-30T22:00:00.000Z",
    );
  });
});
