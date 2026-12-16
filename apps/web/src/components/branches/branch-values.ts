import {
  SERVICE_REGION,
  type Branch,
  type BranchTimezone,
  type Coordinates,
  type Province,
  type TimeRange,
} from "@fidelly/domain";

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
  /** The confirmed pin, or null ("Ubicación sin confirmar"). */
  readonly location: Coordinates | null;
}

export const emptyBranch: BranchFormValues = {
  name: "",
  // Province and time zone are not asked: new branches are in the service region.
  address: { street: "", number: "", city: "", province: SERVICE_REGION.province, postalCode: "" },
  timezone: SERVICE_REGION.timezone,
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
  location: null,
};

export function valuesOf(branch: Branch): BranchFormValues {
  return {
    name: branch.name,
    address: branch.address,
    timezone: branch.timezone,
    phone: branch.phone ?? "",
    hours: branch.hours.map((day) => [...day]),
    location: branch.location
      ? { latitude: branch.location.latitude, longitude: branch.location.longitude }
      : null,
  };
}
