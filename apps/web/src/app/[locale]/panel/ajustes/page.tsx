import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { sectionMetadata } from "@/components/panel/section-page";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";

export function generateMetadata() {
  return sectionMetadata("settings");
}

/** Ajustes index: each group of settings is its own page. */
export default async function SettingsPage() {
  await requireOwner();
  const t = await getTranslations("sections.settings");
  const business = await getTranslations("settings.business");
  const account = await getTranslations("account");
  const tags = await getTranslations("tags");
  const entries = [
    {
      href: paths.businessSettings,
      title: business("title"),
      description: t("businessDescription"),
    },
    { href: paths.branches, title: t("branchesTitle"), description: t("branchesDescription") },
    { href: paths.tags, title: tags("title"), description: t("tagsDescription") },
    { href: paths.activity, title: t("activityTitle"), description: t("activityDescription") },
    { href: paths.account, title: account("title"), description: t("accountDescription") },
  ];
  return (
    <div className="grid gap-6">
      <h1 className="text-3xl">{t("title")}</h1>
      <ul className="grid gap-3">
        {entries.map((entry) => (
          <li key={entry.href}>
            <Link
              href={entry.href}
              className="flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4 transition-colors hover:bg-primary-soft/50"
            >
              <span className="grid gap-0.5">
                <span className="font-medium">{entry.title}</span>
                <span className="text-sm text-muted-foreground">{entry.description}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
