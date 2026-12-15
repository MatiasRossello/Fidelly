import type { BranchDetails, BranchTimezone, Province, TimeRange } from "@fidelly/domain";

/** Pure form state helpers, usable from server pages (no "use client" here). */
export type EditableHours = TimeRange[][];

export interface BranchFormValues {
  readonly name: string;
  readonly address: {
    readonly street: string;
    readonly number: string;
    readonly city: string;
    readonly province: Province;
    readonly postalCode: string;
  };
  readonly timezone: BranchTimezone;
  readonly phone: string;
  readonly hours: EditableHours;
}

export const emptyBranch: BranchFormValues = {
  name: "",
  address: { street: "", number: "", city: "", province: "caba", postalCode: "" },
  timezone: "America/Argentina/Buenos_Aires",
  phone: "",
  hours: [
    [{ opens: "09:00", closes: "18:00" }],
    [{ opens: "09:00", closes: "18:00" }],
    [{ opens: "09:00", closes: "18:00" }],
    [{ opens: "09:00", closes: "18:00" }],
    [{ opens: "09:00", closes: "18:00" }],
    [],
    [],
  ],
};

export function valuesOf(details: BranchDetails): BranchFormValues {
  return { ...details, phone: details.phone ?? "", hours: details.hours.map((day) => [...day]) };
}
