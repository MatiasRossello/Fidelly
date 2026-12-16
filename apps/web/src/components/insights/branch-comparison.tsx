import type { BranchComparison as Row } from "@fidelly/db";
import { getFormatter, getTranslations } from "next-intl/server";

const METRICS = ["signups", "stamps", "redemptions"] as const;

/**
 * The period across branches (CLAUDE.md §7.3). A table with an inline bar per number: the bar
 * length compares, the number is always printed.
 */
export async function BranchComparison({ rows }: { readonly rows: readonly Row[] }) {
  const t = await getTranslations("insights.branches");
  const format = await getFormatter();
  const max = Object.fromEntries(
    METRICS.map((metric) => [metric, Math.max(1, ...rows.map((row) => row[metric]))]),
  ) as Record<(typeof METRICS)[number], number>;
  return (
    <section aria-labelledby="branches-title" className="grid gap-3">
      <h2 id="branches-title" className="text-xl">
        {t("title")}
      </h2>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col" className="py-2 pr-4">
                {t("branch")}
              </th>
              {METRICS.map((metric) => (
                <th key={metric} scope="col" className="py-2 pr-4">
                  {t(metric)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.branchId} className="border-t border-border">
                <th scope="row" className="py-2 pr-4 text-left font-medium">
                  {row.name}
                </th>
                {METRICS.map((metric) => (
                  <td key={metric} className="py-2 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="w-10 text-right tabular-nums">
                        {format.number(row[metric])}
                      </span>
                      {/* SVG attributes, not inline styles: the CSP allows no style attributes. */}
                      <svg aria-hidden="true" width="100" height="8" className="shrink-0">
                        <rect
                          width={Math.max(
                            row[metric] > 0 ? 4 : 0,
                            (row[metric] / max[metric]) * 100,
                          )}
                          height="8"
                          rx="4"
                          className="fill-primary"
                        />
                      </svg>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
