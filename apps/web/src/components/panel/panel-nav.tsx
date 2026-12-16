"use client";

import { Button } from "@fidelly/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@fidelly/ui/components/sheet";
import { CircleUser, Ellipsis, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SignOutButton } from "@/components/auth/account-forms";
import { LocaleSelect } from "@/components/locale-select";
import { ThemeSelect } from "@/components/theme-select";
import { Link, usePathname } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { isActive, navItems, type NavItem } from "./nav-items";

function NavLink({
  item,
  pathname,
  compact,
  onNavigate,
}: {
  readonly item: NavItem;
  readonly pathname: string;
  readonly compact: boolean;
  readonly onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={
        compact
          ? `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium transition-colors ${
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`
          : `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
              active
                ? "bg-primary-soft text-primary-soft-foreground"
                : "text-muted-foreground hover:bg-primary-soft/60 hover:text-foreground"
            }`
      }
    >
      <Icon aria-hidden="true" className={compact ? "size-6" : "size-5"} />
      <span>{t(item.key)}</span>
    </Link>
  );
}

export interface Account {
  readonly name: string;
  readonly email: string;
}

function Preferences() {
  const t = useTranslations("nav");
  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium text-muted-foreground">{t("preferences")}</p>
      <LocaleSelect />
      <ThemeSelect />
    </div>
  );
}

/** Who is using the panel, with Ajustes and Cerrar sesión, at the foot of the menu. */
function AccountBlock({
  account,
  pathname,
  onNavigate,
}: {
  readonly account: Account;
  readonly pathname: string;
  readonly onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const settingsActive = isActive(pathname, paths.settings);
  return (
    <div className="grid gap-2 border-t border-border pt-4">
      <div className="flex min-w-0 items-center gap-3 px-1">
        <CircleUser aria-hidden="true" className="size-9 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="sr-only">{t("account")}</p>
          <p className="truncate text-sm font-semibold">{account.name}</p>
          <p className="truncate text-xs text-muted-foreground">{account.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant={settingsActive ? "secondary" : "outline"} className="flex-1">
          <Link
            href={paths.settings}
            aria-current={settingsActive ? "page" : undefined}
            onClick={onNavigate}
          >
            <Settings aria-hidden="true" />
            {t("settings")}
          </Link>
        </Button>
        <SignOutButton />
      </div>
    </div>
  );
}

/** Desktop and tablet (lg and up): fixed sidebar with every section. */
export function Sidebar({
  businessName,
  account,
}: {
  readonly businessName: string;
  readonly account: Account;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-border bg-surface p-4 lg:flex">
      <Link href="/panel" className="px-3 font-heading text-xl font-extrabold text-primary">
        {businessName}
      </Link>
      <nav aria-label={t("label")} className="flex-1">
        <ul className="grid gap-1">
          {navItems
            .filter((item) => item.key !== "settings")
            .map((item) => (
              <li key={item.key}>
                <NavLink item={item} pathname={pathname} compact={false} />
              </li>
            ))}
        </ul>
      </nav>
      <Preferences />
      <AccountBlock account={account} pathname={pathname} />
    </aside>
  );
}

/** Phones: bottom bar with the counter sections and a "More" sheet for the rest. */
export function BottomNav({ account }: { readonly account: Account }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const secondary = navItems.filter((item) => !item.primaryOnMobile && item.key !== "settings");
  const close = () => {
    setOpen(false);
  };
  const secondaryActive = navItems.some(
    (item) => !item.primaryOnMobile && isActive(pathname, item.href),
  );
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="flex items-stretch gap-1 px-2 py-1">
        {navItems
          .filter((item) => item.primaryOnMobile)
          .map((item) => (
            <li key={item.key} className="flex flex-1">
              <NavLink item={item} pathname={pathname} compact />
            </li>
          ))}
        <li className="flex flex-1">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                className={`h-auto min-h-14 flex-1 flex-col gap-1 px-1 text-xs font-medium ${
                  secondaryActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Ellipsis aria-hidden="true" className="size-6" />
                {t("more")}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" closeLabel={t("close")} className="gap-6 p-4">
              <SheetHeader className="p-0">
                <SheetTitle>{t("moreTitle")}</SheetTitle>
                <SheetDescription className="sr-only">{t("label")}</SheetDescription>
              </SheetHeader>
              <ul className="grid gap-1">
                {secondary.map((item) => (
                  <li key={item.key}>
                    <NavLink item={item} pathname={pathname} compact={false} onNavigate={close} />
                  </li>
                ))}
              </ul>
              <Preferences />
              <AccountBlock account={account} pathname={pathname} onNavigate={close} />
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
