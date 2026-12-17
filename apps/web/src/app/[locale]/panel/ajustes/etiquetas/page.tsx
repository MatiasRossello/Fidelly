import { Tags } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SettingsHeader } from "@/components/settings/settings-ui";
import { TagsManager } from "@/components/tags/tags-manager";
import { requireOwner } from "@/server/auth/guards";
import { loadTags } from "@/server/panel-data";

export async function generateMetadata() {
  const t = await getTranslations("tags");
  return { title: t("title") };
}

/** Ajustes → Etiquetas (CLAUDE.md §2.7). */
export default async function TagsPage() {
  const owner = await requireOwner();
  const tags = await loadTags(owner);
  const t = await getTranslations("tags");
  const settings = await getTranslations("sections.settings");
  return (
    <div className="grid max-w-3xl gap-6">
      <SettingsHeader
        icon={Tags}
        title={t("title")}
        description={t("intro")}
        backLabel={settings("title")}
      />
      <TagsManager tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))} />
    </div>
  );
}
