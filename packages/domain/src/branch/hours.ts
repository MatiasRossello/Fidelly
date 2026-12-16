import { z } from "zod";
import { localTimeIn } from "../shared/local-time";

/** ISO weekdays, Monday first. Index 0 of `WeeklyHours` is Monday. */
export const WEEKDAYS = 7;
/** Most ranges in one day (split schedules, CLAUDE.md §2.1). */
export const MAX_RANGES_PER_DAY = 4;

const opensSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Closing may be "24:00" (end of day). Ranges never cross midnight [SUPUESTO]. */
const closesSchema = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/);

export function minutesOf(time: string): number {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export const timeRangeSchema = z
  .object({ opens: opensSchema, closes: closesSchema })
  .refine((range) => minutesOf(range.opens) < minutesOf(range.closes), {
    error: "invalid_range",
  });
export type TimeRange = z.infer<typeof timeRangeSchema>;

/** One day: an empty list means closed. Ranges come back sorted by opening time. */
export const dayHoursSchema = z
  .array(timeRangeSchema)
  .max(MAX_RANGES_PER_DAY)
  .transform((ranges) => [...ranges].sort((a, b) => minutesOf(a.opens) - minutesOf(b.opens)))
  .superRefine((ranges, context) => {
    for (let index = 1; index < ranges.length; index++) {
      const previous = ranges[index - 1];
      const current = ranges[index];
      if (previous && current && minutesOf(current.opens) < minutesOf(previous.closes)) {
        context.addIssue({ code: "custom", message: "overlapping_ranges", path: [index] });
      }
    }
  });

export const weeklyHoursSchema = z.array(dayHoursSchema).length(WEEKDAYS);
export type WeeklyHours = z.infer<typeof weeklyHoursSchema>;

export const ALWAYS_CLOSED: WeeklyHours = Array.from({ length: WEEKDAYS }, () => []);

/**
 * Whether the branch is open at `instant` on its own clock (CLAUDE.md §2.6: the nearby notice
 * only during opening hours). Opening time is inside the range, closing time is not.
 */
export function isOpenAt(hours: WeeklyHours, timeZone: string, instant: Date): boolean {
  const local = localTimeIn(timeZone, instant);
  const ranges = hours[local.weekday] ?? [];
  return ranges.some(
    (range) => minutesOf(range.opens) <= local.minutes && local.minutes < minutesOf(range.closes),
  );
}
