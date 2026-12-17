"use client";

// Listens for the browser's install offer from the first panel page (Ajustes → Instalar app).
import "@/lib/install-prompt";
import { Avatar } from "@fidelly/ui/components/avatar";
import { Button } from "@fidelly/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@fidelly/ui/components/sheet";
import { Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Isotype } from "@/components/brand/isotype";
import { Link, usePathname } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { AccountMenu, type Account } from "./account-menu";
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
          ? `group flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold transition-colors ${
              active ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`
          : `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
              active
                ? "bg-primary text-primary-foreground shadow-card"
                : "text-muted-foreground hover:bg-primary-soft/70 hover:text-foreground"
            }`
      }
    >
      {compact ? (
        <span
          className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
            active ? "bg-primary-soft" : ""
          }`}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>
      ) : (
        <Icon aria-hidden="true" className="size-5" />
      )}
      <span>{t(item.key)}</span>
    </Link>
  );
}

/** The Fidelly mark, linking to the panel's home. */
export function BrandLink() {
  return (
    <Link
      href={paths.panel}
      className="flex items-center gap-2.5 rounded-xl font-heading text-xl font-extrabold text-primary"
    >
      <Isotype size={32} priority />
      Fidelly
    </Link>
  );
}

/** Ajustes sits at the foot of the sidebar, next to the account, not among the sections. */
const settingsItem = navItems.find((item) => item.key === "settings");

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
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-border/70 bg-surface px-4 py-5 lg:flex">
      <div className="grid gap-4">
        <div className="px-2">
          <BrandLink />
        </div>
        {/* The business this panel belongs to; its settings are one click away. */}
        <Link
          href={paths.businessSettings}
          className="flex min-w-0 items-center gap-3 rounded-2xl bg-primary-soft/60 p-2.5 transition-colors hover:bg-primary-soft"
        >
          <Avatar name={businessName} size="sm" tone="reward" />
          <span className="truncate text-sm font-semibold">{businessName}</span>
        </Link>
      </div>
      <nav aria-label={t("label")} className="flex-1 overflow-y-auto">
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
      <div className="grid gap-1 border-t border-border/70 pt-3">
        {settingsItem ? <NavLink item={settingsItem} pathname={pathname} compact={false} /> : null}
        <AccountMenu account={account} />
      </div>
    </aside>
  );
}

/** Phones: bottom bar with the counter sections and a "More" sheet for the rest. */
export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const secondary = navItems.filter((item) => !item.primaryOnMobile);
  const close = () => {
    setOpen(false);
  };
  const secondaryActive = navItems.some(
    (item) => !item.primaryOnMobile && isActive(pathname, item.href),
  );
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-raised backdrop-blur lg:hidden"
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
                className={`h-auto min-h-14 flex-1 flex-col gap-1 rounded-xl px-1 text-xs font-semibold shadow-none ${
                  secondaryActive ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full ${
                    secondaryActive ? "bg-primary-soft" : ""
                  }`}
                >
                  <Ellipsis aria-hidden="true" className="size-5" />
                </span>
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
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
