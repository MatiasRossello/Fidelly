"use client";

import { ChevronRight, Menu, Moon, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import { Button } from "./landing-button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@fidelly/ui/components/sheet";

import { Link, usePathname } from "@/i18n/navigation";
import { appRoutes, sectionHref, sectionIds } from "@/lib/site";

import { BrandLogo } from "./brand-logo";
import { ScrollProgress } from "./motion-primitives";

const NAV_ITEMS = [
  { id: sectionIds.how, key: "how" },
  { id: sectionIds.features, key: "features" },
  { id: sectionIds.wallets, key: "wallets" },
  { id: sectionIds.pricing, key: "pricing" },
  { id: sectionIds.faq, key: "faq" },
] as const;

function ThemeToggle() {
  const t = useTranslations("Nav");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t("themeToggle")}
      onClick={() => {
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }}
    >
      <Sun className="size-5 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-5 dark:block" aria-hidden="true" />
    </Button>
  );
}

function LocaleSwitcher() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const pathname = usePathname();
  const otherLocale = locale === "es" ? "en" : "es";
  return (
    <Button asChild variant="ghost" size="icon">
      <Link href={pathname} locale={otherLocale} hrefLang={otherLocale} aria-label={t("switchTo")}>
        <span aria-hidden="true" className="text-sm font-bold">
          {t("switchToShort")}
        </span>
      </Link>
    </Button>
  );
}

export function Navbar() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const onHome = usePathname() === "/";
  const href = (id: string) => sectionHref(id, { onHome, locale });
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-18 sm:px-8">
        <BrandLogo />

        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={href(item.id)}
                  className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary-soft-foreground"
                >
                  {t(item.key)}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link href={appRoutes.login}>{t("login")}</Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href={appRoutes.signup}>{t("cta")}</Link>
          </Button>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent closeLabel={t("closeMenu")} className="w-[86vw] max-w-sm gap-0 p-0">
              <div className="flex h-16 items-center border-b border-border/70 px-5 pr-14">
                <SheetTitle className="text-lg font-extrabold">{t("menuTitle")}</SheetTitle>
              </div>
              <SheetDescription className="sr-only">{t("menuDescription")}</SheetDescription>
              <nav aria-label={t("label")} className="flex-1 overflow-y-auto px-3 py-4">
                <ul className="flex flex-col gap-1">
                  {NAV_ITEMS.map((item) => (
                    <li key={item.id}>
                      <SheetClose asChild>
                        <a
                          href={href(item.id)}
                          className="flex min-h-12 items-center justify-between rounded-2xl px-4 text-base font-semibold transition-colors hover:bg-primary-soft hover:text-primary-soft-foreground active:bg-primary-soft"
                        >
                          {t(item.key)}
                          <ChevronRight
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </a>
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="flex flex-col gap-3 border-t border-border/70 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                <Button asChild variant="secondary" size="lg">
                  <Link href={appRoutes.login}>{t("login")}</Link>
                </Button>
                <Button asChild size="lg">
                  <Link href={appRoutes.signup}>{t("cta")}</Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <ScrollProgress />
    </header>
  );
}
