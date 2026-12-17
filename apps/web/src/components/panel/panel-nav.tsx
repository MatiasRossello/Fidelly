"use client";

// Listens for the browser's install offer from the first panel page (Ajustes → Instalar app).
import "@/lib/install-prompt";
import { Avatar } from "@fidelly/ui/components/avatar";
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

/** A section of the sidebar. */
function NavLink({ item, pathname }: { readonly item: NavItem; readonly pathname: string }) {
  const t = useTranslations("nav");
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${
        active
          ? "bg-primary text-primary-foreground shadow-card"
          : "text-muted-foreground hover:bg-primary-soft/70 hover:text-foreground"
      }`}
    >
      <Icon aria-hidden="true" className="size-5" />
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
  logoUrl,
  account,
}: {
  readonly businessName: string;
  readonly logoUrl: string | null;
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
          {logoUrl ? (
            // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              className="size-8 shrink-0 rounded-full bg-surface object-contain"
            />
          ) : (
            <Avatar name={businessName} size="sm" tone="reward" />
          )}
          <span className="truncate text-sm font-semibold">{businessName}</span>
        </Link>
      </div>
      <nav aria-label={t("label")} className="flex-1 overflow-y-auto">
        <ul className="grid gap-1">
          {navItems
            .filter((item) => item.key !== "settings")
            .map((item) => (
              <li key={item.key}>
                <NavLink item={item} pathname={pathname} />
              </li>
            ))}
        </ul>
      </nav>
      <div className="grid gap-1 border-t border-border/70 pt-3">
        {settingsItem ? <NavLink item={settingsItem} pathname={pathname} /> : null}
        <AccountMenu account={account} />
      </div>
    </aside>
  );
}

/**
 * Phones: bottom bar with the counter sections, the scanner raised in the middle, and a
 * "More" sheet with the rest as large tiles. The tapped item lights up at once, before the
 * next page arrives, so the bar never feels late.
 */
export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tapped, setTapped] = useState<{ readonly from: string; readonly to: string } | null>(null);
  // The tap only counts while its page is on the way; once the path changes the URL decides.
  const shownPath = tapped && tapped.from === pathname ? tapped.to : pathname;
  const tap = (href: string) => {
    setTapped({ from: pathname, to: href });
    setOpen(false);
  };
  const primary = navItems.filter((item) => item.primaryOnMobile);
  const secondary = navItems.filter((item) => !item.primaryOnMobile);
  const secondaryActive = secondary.some((item) => isActive(shownPath, item.href));
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-raised backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl items-end gap-1 px-2 pt-1 pb-1.5">
        {primary.map((item) => (
          <li key={item.key} className="flex flex-1">
            {item.key === "scanner" ? (
              <ScannerTab item={item} active={isActive(shownPath, item.href)} onTap={tap} />
            ) : (
              <BarLink item={item} active={isActive(shownPath, item.href)} onTap={tap} />
            )}
          </li>
        ))}
        <li className="flex flex-1">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold transition-colors ${
                  secondaryActive || open ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                    secondaryActive || open ? "bg-primary-soft" : ""
                  }`}
                >
                  <Ellipsis aria-hidden="true" className="size-5" />
                </span>
                {t("more")}
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              closeLabel={t("close")}
              className="gap-5 rounded-t-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            >
              <SheetHeader className="p-0">
                <SheetTitle>{t("moreTitle")}</SheetTitle>
                <SheetDescription className="sr-only">{t("label")}</SheetDescription>
              </SheetHeader>
              <ul className="grid grid-cols-3 gap-3">
                {secondary.map((item) => {
                  const active = isActive(shownPath, item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          tap(item.href);
                        }}
                        className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border p-2 text-center text-sm font-semibold transition-colors active:scale-[0.97] ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-surface-elevated hover:bg-primary-soft/60"
                        }`}
                      >
                        <span
                          className={`grid size-11 place-items-center rounded-2xl ${
                            active
                              ? "bg-primary-foreground/15"
                              : "bg-primary-soft text-primary-soft-foreground"
                          }`}
                        >
                          <Icon aria-hidden="true" className="size-5" />
                        </span>
                        {t(item.key)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}

function BarLink({
  item,
  active,
  onTap,
}: {
  readonly item: NavItem;
  readonly active: boolean;
  readonly onTap: (href: string) => void;
}) {
  const t = useTranslations("nav");
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={() => {
        onTap(item.href);
      }}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold transition-colors ${
        active ? "text-primary" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <span
        className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
          active ? "bg-primary-soft" : ""
        }`}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      {t(item.key)}
    </Link>
  );
}

/** The counter's main tool: a raised round button in the middle of the bar. */
function ScannerTab({
  item,
  active,
  onTap,
}: {
  readonly item: NavItem;
  readonly active: boolean;
  readonly onTap: (href: string) => void;
}) {
  const t = useTranslations("nav");
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={() => {
        onTap(item.href);
      }}
      className={`group flex flex-1 flex-col items-center gap-1 px-1 text-xs font-semibold transition-colors ${
        active ? "text-primary" : "text-foreground"
      }`}
    >
      <span
        className={`-mt-6 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/35 ring-4 ring-surface transition-transform group-active:scale-95 ${
          active ? "ring-primary-soft" : ""
        }`}
      >
        <Icon aria-hidden="true" className="size-6" />
      </span>
      {t(item.key)}
    </Link>
  );
}
