/** Wall-clock reading of an instant in a time zone (CLAUDE.md §5.2: stored in UTC, shown local). */
export interface LocalTime {
  readonly year: number;
  /** 1–12. */
  readonly month: number;
  /** 1–31. */
  readonly day: number;
  /** ISO weekday, Monday = 0 … Sunday = 6, the index of `WeeklyHours`. */
  readonly weekday: number;
  /** Minutes since local midnight, 0–1439. */
  readonly minutes: number;
}

const WEEKDAY_INDEX: Readonly<Record<string, number>> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Reads `instant` on the clock of `timeZone` (an IANA name such as America/Argentina/Cordoba). */
export function localTimeIn(timeZone: string, instant: Date): LocalTime {
  const parts: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) parts[part.type] = part.value;
  const hour = Number(parts.hour) % 24;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAY_INDEX[parts.weekday ?? ""] ?? 0,
    minutes: hour * 60 + Number(parts.minute),
  };
}

/** "2026-12-16": the local calendar date, used for once-a-day rules. */
export function localDateOf(time: Pick<LocalTime, "year" | "month" | "day">): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${time.year}-${pad(time.month)}-${pad(time.day)}`;
}
