import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/panel/back-link";
import { TagsManager } from "@/components/tags/tags-manager";
import { paths } from "@/lib/paths";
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
    <div className="grid max-w-2xl gap-6">
      <BackLink href={paths.settings}>{settings("title")}</BackLink>
      <div className="grid gap-1">
        <h1 className="text-3xl">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <TagsManager tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))} />
    </div>
  );
}
