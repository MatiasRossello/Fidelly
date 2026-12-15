/** Panel dates: Argentina only (CLAUDE.md §1), shown and filtered in an explicit zone. */
export const PANEL_TIMEZONE = "America/Argentina/Buenos_Aires";

/** UTC offset of `timeZone` at `at`, in minutes (e.g. -180 for UTC-03:00). */
function offsetMinutes(timeZone: string, at: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? "");
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

/** Instant at which the calendar day `YYYY-MM-DD` starts in `timeZone`. */
export function startOfZonedDay(day: string, timeZone: string): Date {
  const utcMidnight = new Date(`${day}T00:00:00Z`);
  return new Date(utcMidnight.getTime() - offsetMinutes(timeZone, utcMidnight) * 60_000);
}

/** Start of the next calendar day: the exclusive upper bound of `day`. */
export function startOfNextZonedDay(day: string, timeZone: string): Date {
  const next = new Date(`${day}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return startOfZonedDay(next.toISOString().slice(0, 10), timeZone);
}
