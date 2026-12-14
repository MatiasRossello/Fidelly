import { LayoutDashboard } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { requireOwner } from "@/server/auth/guards";

export function generateMetadata() {
  return sectionMetadata("summary");
}

/** Resumen: metrics arrive with real data (Fase 5); for now the empty state. */
export default async function SummaryPage() {
  const { business } = await requireOwner();
  const panel = await getTranslations("panel");
  const t = await getTranslations("sections.summary");
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-3xl">{panel("welcome", { business: business.name })}</h1>
        <p className="text-muted-foreground">{t("title")}</p>
      </div>
      <EmptyState icon={LayoutDashboard} title={t("emptyTitle")}>
        {t("emptyBody")}
      </EmptyState>
    </div>
  );
}
