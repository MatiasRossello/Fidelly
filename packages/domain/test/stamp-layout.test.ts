import { describe, expect, it } from "vitest";
import { MAX_STAMPS_PER_ROW, stampRows } from "../src/card/stamp-layout";

describe("stampRows", () => {
  it("keeps up to five stamps in a single row", () => {
    expect(stampRows(2)).toEqual([2]);
    expect(stampRows(5)).toEqual([5]);
  });

  it("splits evenly, longer rows first", () => {
    expect(stampRows(6)).toEqual([3, 3]);
    expect(stampRows(7)).toEqual([4, 3]);
    expect(stampRows(10)).toEqual([5, 5]);
    expect(stampRows(11)).toEqual([4, 4, 3]);
  });

  it("never puts more than five in a row and keeps the total, up to 30 stamps", () => {
    for (let total = 1; total <= 30; total += 1) {
      const rows = stampRows(total);
      expect(rows.reduce((sum, count) => sum + count, 0)).toBe(total);
      expect(Math.max(...rows)).toBeLessThanOrEqual(MAX_STAMPS_PER_ROW);
    }
  });

  it("has no rows for no stamps", () => {
    expect(stampRows(0)).toEqual([]);
  });
});
