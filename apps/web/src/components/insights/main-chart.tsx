import type { SeriesPoint } from "@fidelly/db";
import { getFormatter, getTranslations } from "next-intl/server";
import { BarChart } from "@/components/insights/bar-chart";

/**
 * The Resumen's main chart: stamps given over the period, the activity that matters most.
 * The full set (sign-ups, redemptions, tables) lives in Analíticas.
 */
export async function MainChart({
  series,
  bucket,
}: {
  readonly series: readonly SeriesPoint[];
  readonly bucket: "day" | "week";
}) {
  const t = await getTranslations("insights");
  const s = await getTranslations("insights.series");
  const format = await getFormatter();
  // Buckets are calendar dates: format them as such, in UTC, so no zone shifts the day.
  const dateOf = (bucketDate: string) =>
    format.dateTime(new Date(`${bucketDate}T12:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const labelOf = (bucketDate: string) =>
    bucket === "week" ? s("weekOf", { date: dateOf(bucketDate) }) : dateOf(bucketDate);
  const total = series.reduce((sum, point) => sum + point.stamps, 0);
  const first = series[0]?.bucket;
  const last = series.at(-1)?.bucket;

  return (
    <section aria-labelledby="main-chart-title" className="grid gap-3 surface-card p-4 sm:p-6">
      <h2 id="main-chart-title" className="flex items-baseline justify-between gap-2 text-xl">
        {t("mainChartTitle")}
        <span className="text-3xl font-extrabold tabular-nums">{format.number(total)}</span>
      </h2>
      <BarChart
        heightClass="h-56"
        label={s("chartLabel", { metric: s("stamps"), total })}
        startLabel={first ? labelOf(first) : ""}
        endLabel={last ? labelOf(last) : ""}
        bars={series.map((point) => ({
          label: `${labelOf(point.bucket)}: ${format.number(point.stamps)}`,
          value: point.stamps,
        }))}
      />
    </section>
  );
}
