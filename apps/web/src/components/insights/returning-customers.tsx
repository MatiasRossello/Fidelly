import { returnReading, type InsightSummary } from "@fidelly/domain";
import { UserRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { InsightCard } from "@/components/insights/insight-card";

/** How many customers come back, drawn as people: no percentages to work out. */
export async function ReturningCustomers({ summary }: { readonly summary: InsightSummary }) {
  const t = await getTranslations("insights.returning");
  const reading = returnReading(summary);
  const { returned, outOf, nearly } = reading ?? { returned: 0, outOf: 10, nearly: null };
  const answer =
    reading === null
      ? t("empty")
      : nearly === null
        ? t(outOf < 10 ? "exact" : "answer", { returned, outOf })
        : t(nearly);
  return (
    <InsightCard id="returning" label={t("title")} answer={answer} className="flex-1">
      <div aria-hidden="true" className="my-auto grid grid-cols-5 place-items-center gap-3">
        {Array.from({ length: outOf }, (_, index) => (
          <UserRound
            key={index}
            strokeWidth={1.75}
            className={`size-10 fill-current ${
              index < returned ? "text-primary" : "text-primary/20"
            }`}
          />
        ))}
      </div>
    </InsightCard>
  );
}
