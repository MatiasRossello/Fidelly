import type { ProgramDetails, StampIcon } from "@fidelly/domain";

/** Pure editor state helpers, usable from server pages (no "use client" here). */
export interface EditorValues {
  name: string;
  stampsRequired: string;
  rewardDescription: string;
  design: {
    backgroundColor: string;
    foregroundColor: string;
    labelColor: string;
    stampIcon: StampIcon;
  };
  proximity: { enabled: boolean; text: string };
  birthday: { enabled: boolean; text: string; validDays: string };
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
    design: { ...details.design },
    proximity: { ...details.proximity },
    birthday: { ...details.birthday, validDays: String(details.birthday.validDays) },
    minMinutesBetweenStamps: String(details.minMinutesBetweenStamps),
  };
}

/** Numbers are typed as text; an empty or non-numeric field fails the domain schema. */
export function toInput(values: EditorValues) {
  const number = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
  return {
    ...values,
    stampsRequired: number(values.stampsRequired),
    birthday: { ...values.birthday, validDays: number(values.birthday.validDays) },
    minMinutesBetweenStamps: number(values.minMinutesBetweenStamps),
  };
}
