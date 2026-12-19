import {
  ChevronRight,
  MapPin,
  MonitorDown,
  ShieldCheck,
  Store,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/panel/page-header";
import { sectionMetadata } from "@/components/panel/section-page";
import { IconTile } from "@/components/settings/settings-ui";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";

export function generateMetadata() {
  return sectionMetadata("settings");
}

interface Entry {
  readonly href: string;
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
}

/**
 * Ajustes index: one short list, each row says in a line what is inside. The activity log is hidden
 * for now (owner's call, 2026-12-17); /panel/ajustes/actividad still works and every change is
 * still audited (CLAUDE.md §2.8).
 */
export default async function SettingsPage() {
  await requireOwner();
  const t = await getTranslations("sections.settings");
  const businessT = await getTranslations("settings.business");
  const account = await getTranslations("account");
  const tags = await getTranslations("tags");
  const app = await getTranslations("settings.app");
  const entries: readonly Entry[] = [
    {
      href: paths.businessSettings,
      icon: Store,
      title: businessT("title"),
      description: t("rows.business"),
    },
    {
      href: paths.branches,
      icon: MapPin,
      title: t("branchesTitle"),
      description: t("rows.branches"),
    },
    { href: paths.tags, icon: Tags, title: tags("title"), description: t("rows.tags") },
    {
      href: paths.account,
      icon: ShieldCheck,
      title: account("title"),
      description: t("rows.account"),
    },
    { href: paths.installApp, icon: MonitorDown, title: app("title"), description: t("rows.app") },
  ];
  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} />
      <ul className="grid gap-2">
        {entries.map((entry) => (
          <li key={entry.href} className="grid">
            <Link
              href={entry.href}
              className="group flex min-h-16 items-center gap-4 surface-card px-5 py-3 transition-[background-color,box-shadow] hover:bg-primary-soft/40 hover:shadow-[var(--shadow-raised)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <IconTile icon={entry.icon} />
              <span className="grid min-w-0 grow">
                <span className="text-lg font-semibold">{entry.title}</span>
                <span className="text-sm text-pretty text-muted-foreground">
                  {entry.description}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
