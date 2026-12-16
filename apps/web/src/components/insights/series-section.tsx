import type { SeriesPoint } from "@fidelly/db";
import { getFormatter, getTranslations } from "next-intl/server";
import { BarChart } from "@/components/insights/bar-chart";

const METRICS = ["signups", "stamps", "redemptions"] as const;

/**
 * Sign-ups, stamps and redemptions over the period (CLAUDE.md §7.3): one small chart per measure
 * (never two scales on one axis) and one table with the same numbers.
 */
export async function SeriesSection({
  series,
  bucket,
}: {
  readonly series: readonly SeriesPoint[];
  readonly bucket: "day" | "week";
}) {
  const t = await getTranslations("insights.series");
  const format = await getFormatter();
  // Buckets are calendar dates: format them as such, in UTC, so no zone shifts the day.
  const dateOf = (bucketDate: string) =>
    format.dateTime(new Date(`${bucketDate}T12:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const labelOf = (bucketDate: string) =>
    bucket === "week" ? t("weekOf", { date: dateOf(bucketDate) }) : dateOf(bucketDate);
  const first = series[0]?.bucket;
  const last = series.at(-1)?.bucket;

  return (
    <section aria-labelledby="series-title" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="series-title" className="text-xl">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t(bucket)}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {METRICS.map((metric) => {
          const total = series.reduce((sum, point) => sum + point[metric], 0);
          return (
            <div
              key={metric}
              className="grid gap-3 rounded-2xl border border-border bg-surface p-4"
            >
              <h3 className="flex items-baseline justify-between gap-2 text-base">
                {t(metric)}
                <span className="text-2xl font-extrabold tabular-nums">{format.number(total)}</span>
              </h3>
              <BarChart
                label={t("chartLabel", { metric: t(metric), total })}
                startLabel={first ? labelOf(first) : ""}
                endLabel={last ? labelOf(last) : ""}
                bars={series.map((point) => ({
                  label: `${labelOf(point.bucket)}: ${format.number(point[metric])}`,
                  value: point[metric],
                }))}
              />
            </div>
          );
        })}
      </div>
      <details className="rounded-2xl border border-border bg-surface p-4">
        <summary className="cursor-pointer font-medium">{t("table")}</summary>
        <div className="mt-3 max-h-96 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th scope="col" className="py-2 pr-4">
                  {t("date")}
                </th>
                {METRICS.map((metric) => (
                  <th key={metric} scope="col" className="py-2 pr-4 text-right">
                    {t(metric)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.bucket} className="border-t border-border">
                  <th scope="row" className="py-1.5 pr-4 text-left font-normal">
                    {labelOf(point.bucket)}
                  </th>
                  {METRICS.map((metric) => (
                    <td key={metric} className="py-1.5 pr-4 text-right tabular-nums">
                      {format.number(point[metric])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
