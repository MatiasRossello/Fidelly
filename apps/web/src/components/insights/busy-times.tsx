import type { HeatCell } from "@fidelly/db";
import { peakIndex } from "@fidelly/domain";
import { getFormatter, getTranslations } from "next-intl/server";
import { Column } from "@/components/insights/column";
import { InsightCard } from "@/components/insights/insight-card";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** The busiest weekday and the busiest hour (CLAUDE.md §7.3), each said in its title. */
export async function BusyTimes({ cells }: { readonly cells: readonly HeatCell[] }) {
  const t = await getTranslations("insights.busy");
  const format = await getFormatter();
  if (cells.length === 0) return null;

  const sumOf = (matches: (cell: HeatCell) => boolean) =>
    cells.filter(matches).reduce((sum, cell) => sum + cell.stamps, 0);
  const days = WEEKDAYS.map((weekday) => sumOf((cell) => cell.weekday === weekday));
  const used = cells.map((cell) => cell.hour);
  // From the first to the last hour with a stamp, with a neighbour at each side.
  const from = Math.max(0, Math.min(...used) - 1);
  const to = Math.min(23, Math.max(...used) + 1);
  const hours = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  const byHour = hours.map((hour) => sumOf((cell) => cell.hour === hour));

  const topDay = peakIndex(days);
  const topHour = peakIndex(byHour);
  const busiestHour = topHour === null ? undefined : hours[topHour];
  // 2024-01-01 was a Monday: any week works to name the days.
  const dayName = (index: number, weekday: "long" | "short") =>
    format.dateTime(new Date(Date.UTC(2024, 0, 1 + index, 12)), { weekday, timeZone: "UTC" });
  const labelEvery = Math.ceil(hours.length / 6);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <InsightCard
        id="busy-day"
        label={topDay === null ? t("days") : t("topDay")}
        answer={topDay === null ? null : dayName(topDay, "long")}
      >
        <ul className="grid h-44 grid-cols-7 gap-1.5">
          {days.map((value, index) => (
            <li key={index} className="flex min-w-0 flex-col gap-1.5">
              <div className="min-h-0 flex-1">
                <Column
                  value={value}
                  max={Math.max(...days)}
                  highlighted={topDay === null || index === topDay}
                  number={value === 0 ? null : format.number(value)}
                />
              </div>
              <span
                aria-hidden="true"
                className={`text-center text-xs capitalize ${index === topDay ? "font-extrabold" : "text-muted-foreground"}`}
              >
                {dayName(index, "short")}
              </span>
              <span className="sr-only">
                {t("stamps", { when: dayName(index, "long"), count: value })}
              </span>
            </li>
          ))}
        </ul>
      </InsightCard>

      <InsightCard
        id="busy-hour"
        label={busiestHour === undefined ? t("hours") : t("topHour")}
        answer={
          busiestHour === undefined
            ? null
            : t("hourRange", { from: busiestHour, to: (busiestHour + 1) % 24 })
        }
      >
        <ul className="flex h-44">
          {hours.map((hour, index) => {
            const value = byHour[index] ?? 0;
            const when = t("hour", { hour });
            return (
              <li
                key={hour}
                title={t("stamps", { when, count: value })}
                className="flex min-w-0 flex-1 flex-col gap-1.5"
              >
                <div className="min-h-0 flex-1">
                  <Column
                    value={value}
                    max={Math.max(...byHour)}
                    highlighted={topHour === null || index === topHour}
                    number={index === topHour ? format.number(value) : null}
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-4 justify-center text-xs whitespace-nowrap text-muted-foreground"
                >
                  {index % labelEvery === 0 ? when : null}
                </span>
                <span className="sr-only">{t("stamps", { when, count: value })}</span>
              </li>
            );
          })}
        </ul>
      </InsightCard>
    </div>
  );
}
