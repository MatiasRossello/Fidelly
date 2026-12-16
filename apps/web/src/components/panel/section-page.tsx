import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireOwner } from "@/server/auth/guards";
import { EmptyState } from "./empty-state";
import { PageHeader } from "./page-header";

type SectionKey = "summary" | "customers" | "analytics" | "programs" | "scanner" | "campaigns";

/** A panel section that has nothing to show yet: title plus its empty state. */
export async function EmptySectionPage({
  section,
  icon,
}: {
  readonly section: SectionKey;
  readonly icon: LucideIcon;
}) {
  // Every page checks again: the shared layout is not re-rendered on client navigation.
  await requireOwner();
  const t = await getTranslations(`sections.${section}`);
  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} />
      <EmptyState icon={icon} title={t("emptyTitle")}>
        {t("emptyBody")}
      </EmptyState>
    </div>
  );
}

export async function sectionMetadata(section: SectionKey | "settings") {
  const t = await getTranslations(`sections.${section}`);
  return { title: t("title") };
}
