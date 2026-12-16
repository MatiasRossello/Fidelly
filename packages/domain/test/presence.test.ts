import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  branchIdSchema,
  businessIdSchema,
  presenceChanges,
  type PresenceCandidate,
  type WeeklyHours,
} from "../src";

// Monday to Sunday 09:00–18:00.
const hours: WeeklyHours = Array.from({ length: 7 }, () => [{ opens: "09:00", closes: "18:00" }]);
const branch = (overrides: Partial<PresenceCandidate> = {}): PresenceCandidate => ({
  businessId: businessIdSchema.parse(randomUUID()),
  branchId: branchIdSchema.parse(randomUUID()),
  timeZone: "America/Argentina/Buenos_Aires",
  hours,
  located: true,
  published: false,
  ...overrides,
});
// 2026-12-16 in Buenos Aires (UTC-3).
const at = (localTime: string) => new Date(`2026-12-16T${localTime}:00-03:00`);

describe("presenceChanges (CLAUDE.md §2.6)", () => {
  it("publishes the location when the branch opens and removes it when it closes", () => {
    const closed = branch();
    expect(presenceChanges([closed], at("08:55"))).toEqual([]);
    expect(presenceChanges([closed], at("09:00"))).toEqual([
      { businessId: closed.businessId, branchId: closed.branchId, published: true },
    ]);
    const open = branch({ published: true });
    expect(presenceChanges([open], at("17:59"))).toEqual([]);
    expect(presenceChanges([open], at("18:00"))).toEqual([
      { businessId: open.businessId, branchId: open.branchId, published: false },
    ]);
  });

  it("never publishes without a confirmed pin, and removes a stale one", () => {
    expect(presenceChanges([branch({ located: false })], at("12:00"))).toEqual([]);
    const stale = branch({ located: false, published: true });
    expect(presenceChanges([stale], at("12:00"))).toEqual([
      { businessId: stale.businessId, branchId: stale.branchId, published: false },
    ]);
  });
});
