import { describe, expect, it } from "vitest";
import {
  groupDays,
  peakIndex,
  periodRange,
  previousRange,
  returnReading,
  seriesStep,
} from "../src";

const day = (bucket: string, stamps: number) => ({ bucket, stamps, signups: 1, redemptions: 0 });

describe("insights in plain words", () => {
  it("compares with the window of the same length right before", () => {
    const range = periodRange("7d", new Date("2026-12-17T12:00:00.000Z"));
    const before = previousRange(range);
    expect(before.to).toEqual(range.from);
    expect(before.from).toEqual(new Date("2026-12-03T12:00:00.000Z"));
  });

  it("draws days, weeks or months by the length of the period", () => {
    expect((["7d", "30d", "90d", "12m"] as const).map(seriesStep)).toEqual([
      "day",
      "day",
      "week",
      "month",
    ]);
  });

  it("adds days up into weeks from Monday and into months", () => {
    // 2026-11-29 is a Sunday; 2026-11-30, a Monday.
    const days = [day("2026-11-29", 1), day("2026-11-30", 2), day("2026-12-01", 4)];
    expect(groupDays(days, "day")).toEqual(days);
    expect(groupDays(days, "week").map((week) => [week.bucket, week.stamps])).toEqual([
      ["2026-11-23", 1],
      ["2026-11-30", 6],
    ]);
    expect(groupDays(days, "month")).toEqual([
      { bucket: "2026-11-01", signups: 2, stamps: 3, redemptions: 0 },
      { bucket: "2026-12-01", signups: 1, stamps: 4, redemptions: 0 },
    ]);
  });

  it("names a peak only when there is a single one", () => {
    expect(peakIndex([1, 5, 2])).toBe(1);
    expect(peakIndex([5, 1, 5])).toBeNull();
    expect(peakIndex([0, 0])).toBeNull();
    expect(peakIndex([])).toBeNull();
  });

  it("says how many customers come back, without hiding the extremes", () => {
    const read = (stampedCards: number, returningCards: number) =>
      returnReading({ stampedCards, returningCards });
    expect(read(0, 0)).toBeNull();
    expect(read(5, 3)).toEqual({ returned: 3, outOf: 5, nearly: null });
    expect(read(40, 27)).toEqual({ returned: 7, outOf: 10, nearly: null });
    expect(read(100, 2)).toEqual({ returned: 0, outOf: 10, nearly: "none" });
    expect(read(100, 98)).toEqual({ returned: 10, outOf: 10, nearly: "all" });
    expect(read(100, 100)).toEqual({ returned: 10, outOf: 10, nearly: null });
    expect(read(100, 0)).toEqual({ returned: 0, outOf: 10, nearly: null });
  });
});
