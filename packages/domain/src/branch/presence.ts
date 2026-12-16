import type { DomainEvent } from "../shared/events";
import type { BranchId, BusinessId } from "../shared/ids";
import { isOpenAt, type WeeklyHours } from "./hours";

/** A branch as the proximity job sees it (CLAUDE.md §2.6). */
export interface PresenceCandidate {
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly timeZone: string;
  readonly hours: WeeklyHours;
  /** The owner confirmed the pin: without it there is no nearby notice (§2.6). */
  readonly located: boolean;
  /** Whether the location is on the branch's passes right now. */
  readonly published: boolean;
}

export interface PresenceChange {
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly published: boolean;
}

export type BranchPresenceChanged = DomainEvent<
  "BranchPresenceChanged",
  { readonly branchId: BranchId; readonly published: boolean }
>;

/**
 * Branches whose passes must gain or lose the location now: it is on only while the branch is
 * open on its own clock and has a confirmed pin (§2.6). Unchanged branches are left alone, so a
 * run every few minutes only touches the passes at opening and closing.
 */
export function presenceChanges(
  candidates: readonly PresenceCandidate[],
  now: Date,
): PresenceChange[] {
  return candidates.flatMap((branch) => {
    const published = branch.located && isOpenAt(branch.hours, branch.timeZone, now);
    return published === branch.published
      ? []
      : [{ businessId: branch.businessId, branchId: branch.branchId, published }];
  });
}
