"use client";

import { Activity, Building2, LayoutDashboard, TriangleAlert, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Isotype } from "@/components/brand/isotype";
import { isActive } from "@/components/panel/nav-items";
import { Link, usePathname } from "@/i18n/navigation";
import { paths } from "@/lib/paths";

type AdminNavKey = "summary" | "businesses" | "failures" | "activity";

const items: readonly { key: AdminNavKey; href: string; icon: LucideIcon }[] = [
  { key: "summary", href: paths.admin, icon: LayoutDashboard },
  { key: "businesses", href: paths.adminBusinesses, icon: Building2 },
  { key: "failures", href: paths.adminFailures, icon: TriangleAlert },
  { key: "activity", href: paths.adminActivity, icon: Activity },
];

/** The superadmin's own menu: never mixed with a business panel (no "sign in as"). */
export function AdminNav() {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  // `/admin` only matches itself, like `/panel`.
  const active = (href: string) =>
    href === paths.admin ? pathname === href : isActive(pathname, href);
  return (
    <nav aria-label={t("label")} className="grid gap-4">
      <Link
        href={paths.admin}
        className="flex items-center gap-2.5 rounded-xl font-heading text-xl font-extrabold text-primary"
      >
        <Isotype size={32} priority />
        <span>
          Fidelly <span className="text-sm font-semibold text-muted-foreground">{t("badge")}</span>
        </span>
      </Link>
      <ul className="flex flex-wrap gap-1 lg:grid">
        {items.map(({ key, href, icon: Icon }) => {
          const current = active(href);
          return (
            <li key={key} className="shrink-0">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
                  current
                    ? "bg-primary text-primary-foreground shadow-card"
                    : "text-muted-foreground hover:bg-primary-soft/70 hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" className="size-5" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
