import type { HeatCell } from "@fidelly/db";
import { getTranslations } from "next-intl/server";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** Sequential scale: one hue (primary), light to dark, by quintile of the busiest cell. */
const STEPS = ["bg-primary/10", "bg-primary/25", "bg-primary/45", "bg-primary/70", "bg-primary"];

/**
 * Stamps by weekday and hour (CLAUDE.md §7.3) as a real table: every cell carries its number, so
 * the shade is never the only cue and screen readers read it as a grid.
 */
export async function Heatmap({ cells }: { readonly cells: readonly HeatCell[] }) {
  const t = await getTranslations("insights.heatmap");
  const counts = new Map(cells.map((cell) => [`${cell.weekday}-${cell.hour}`, cell.stamps]));
  const max = Math.max(0, ...cells.map((cell) => cell.stamps));
  const busiest = cells.reduce<HeatCell | null>(
    (top, cell) => (top === null || cell.stamps > top.stamps ? cell : top),
    null,
  );
  // Only the hours with any stamp, plus their neighbours, keep the table narrow.
  const used = cells.map((cell) => cell.hour);
  const from = used.length ? Math.max(0, Math.min(...used) - 1) : 8;
  const to = used.length ? Math.min(23, Math.max(...used) + 1) : 20;
  const hours = HOURS.filter((hour) => hour >= from && hour <= to);

  return (
    <section aria-labelledby="heatmap-title" className="grid gap-3">
      <h2 id="heatmap-title" className="text-xl">
        {t("title")}
      </h2>
      {max === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          {busiest ? (
            <p>
              {t("busiest", {
                day: t(`weekdays.${String(busiest.weekday)}`),
                hour: String(busiest.hour).padStart(2, "0"),
              })}
            </p>
          ) : null}
          <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-3">
            <table className="w-full border-separate border-spacing-0.5 text-xs">
              <caption className="pb-2 text-left text-sm text-muted-foreground">
                {t("caption")}
              </caption>
              <thead>
                <tr>
                  <td />
                  {hours.map((hour) => (
                    <th key={hour} scope="col" className="px-1 font-medium text-muted-foreground">
                      {String(hour).padStart(2, "0")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WEEKDAYS.map((weekday) => (
                  <tr key={weekday}>
                    <th scope="row" className="pr-2 text-left font-medium">
                      <abbr title={t(`weekdays.${String(weekday)}`)} className="no-underline">
                        {t(`weekdaysShort.${String(weekday)}`)}
                      </abbr>
                    </th>
                    {hours.map((hour) => {
                      const count = counts.get(`${weekday}-${hour}`) ?? 0;
                      const step = count === 0 ? null : Math.min(4, Math.floor((count / max) * 5));
                      return (
                        <td
                          key={hour}
                          title={t("cell", {
                            day: t(`weekdays.${String(weekday)}`),
                            hour: String(hour).padStart(2, "0"),
                            count,
                          })}
                          className={`h-8 min-w-8 rounded text-center tabular-nums ${
                            step === null
                              ? "bg-muted/40 text-muted-foreground"
                              : `${STEPS[step] ?? "bg-primary"} ${step >= 3 ? "text-primary-foreground" : "text-foreground"}`
                          }`}
                        >
                          {count === 0 ? "" : count}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
