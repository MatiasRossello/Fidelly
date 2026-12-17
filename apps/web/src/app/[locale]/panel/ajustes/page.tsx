import {
  ChevronRight,
  History,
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

/** Ajustes index: the settings grouped by what they are about, each group its own page. */
export default async function SettingsPage() {
  const { business } = await requireOwner();
  const t = await getTranslations("sections.settings");
  const businessT = await getTranslations("settings.business");
  const account = await getTranslations("account");
  const tags = await getTranslations("tags");
  const app = await getTranslations("settings.app");
  const groups: readonly {
    readonly id: string;
    readonly title: string;
    readonly entries: readonly Entry[];
  }[] = [
    {
      id: "business",
      title: t("groupBusiness"),
      entries: [
        {
          href: paths.businessSettings,
          icon: Store,
          title: businessT("title"),
          description: t("businessDescription"),
        },
        {
          href: paths.branches,
          icon: MapPin,
          title: t("branchesTitle"),
          description: t("branchesDescription"),
        },
        { href: paths.tags, icon: Tags, title: tags("title"), description: t("tagsDescription") },
      ],
    },
    {
      id: "security",
      title: t("groupSecurity"),
      entries: [
        {
          href: paths.account,
          icon: ShieldCheck,
          title: account("title"),
          description: t("accountDescription"),
        },
        {
          href: paths.activity,
          icon: History,
          title: t("activityTitle"),
          description: t("activityDescription"),
        },
      ],
    },
    {
      id: "device",
      title: t("groupDevice"),
      entries: [
        {
          href: paths.installApp,
          icon: MonitorDown,
          title: app("title"),
          description: t("installAppDescription"),
        },
      ],
    },
  ];
  return (
    <div className="grid gap-8">
      <PageHeader title={t("title")} description={t("intro", { name: business.name })} />
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`settings-${group.id}`} className="grid gap-3">
          <h2
            id={`settings-${group.id}`}
            className="text-xs font-bold tracking-[0.12em] text-muted-foreground uppercase"
          >
            {group.title}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.entries.map((entry) => (
              <li key={entry.href} className="grid">
                <Link
                  href={entry.href}
                  className="group flex items-center gap-4 surface-card px-5 py-4 transition-[background-color,box-shadow,transform] hover:bg-primary-soft/40 hover:shadow-[var(--shadow-raised)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-safe:hover:-translate-y-0.5"
                >
                  <IconTile icon={entry.icon} />
                  <span className="grid min-w-0 grow gap-0.5">
                    <span className="font-semibold">{entry.title}</span>
                    <span className="text-sm text-muted-foreground">{entry.description}</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
