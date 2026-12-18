import type { Milestone, ProgramDetails, StampIcon } from "@fidelly/domain";

/** Pure editor state helpers, usable from server pages (no "use client" here). */
export interface EditorValues {
  name: string;
  stampsRequired: string;
  rewardDescription: string;
  /** Partial rewards along the card (ADR 0011), kept sorted by stamp. */
  milestones: Milestone[];
  design: {
    backgroundColor: string;
    foregroundColor: string;
    labelColor: string;
    stampIcon: StampIcon;
    /** Stamp strip gradient (ADR 0014); null paints it in the background colour. */
    gradient: { from: string; to: string } | null;
  };
  proximity: { enabled: boolean; text: string };
  minMinutesBetweenStamps: string;
  terms: string;
}

export interface BranchOption {
  readonly id: string;
  readonly name: string;
  readonly locationConfirmed: boolean;
}

export function editorValuesOf(details: ProgramDetails): EditorValues {
  return {
    ...details,
    stampsRequired: String(details.stampsRequired),
    milestones: details.milestones.map((milestone) => ({ ...milestone })),
    design: {
      ...details.design,
      gradient: details.design.gradient ? { ...details.design.gradient } : null,
    },
    proximity: { ...details.proximity },
    minMinutesBetweenStamps: String(details.minMinutesBetweenStamps),
  };
}

/** Numbers are typed as text; an empty or non-numeric field fails the domain schema. */
export function toInput(values: EditorValues) {
  const number = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
  return {
    ...values,
    stampsRequired: number(values.stampsRequired),
    minMinutesBetweenStamps: number(values.minMinutesBetweenStamps),
  };
}

/** Sets (or replaces) the partial reward of one stamp, keeping the list in stamp order. */
export function withMilestone(milestones: readonly Milestone[], next: Milestone): Milestone[] {
  return [...milestones.filter((milestone) => milestone.stamp !== next.stamp), next].sort(
    (a, b) => a.stamp - b.stamp,
  );
}

export function withoutMilestone(milestones: readonly Milestone[], stamp: number): Milestone[] {
  return milestones.filter((milestone) => milestone.stamp !== stamp);
}
