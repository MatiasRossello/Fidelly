"use client";

import { localeSchema, locales } from "@fidelly/domain";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { ChevronDown, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

const themes = ["system", "light", "dark"] as const;
const subscribeNoop = () => () => undefined;

/** Language and theme as radio items, for any dropdown menu (keyboard and screen readers). */
export function PreferenceItems() {
  const tl = useTranslations("locale");
  const tt = useTranslations("theme");
  const locale = localeSchema.parse(useLocale());
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const { theme, setTheme } = useTheme();
  // The stored theme is only known on the client.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  return (
    <>
      <DropdownMenuLabel>{tl("label")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={locale}
        onValueChange={(value) => {
          const next = localeSchema.parse(value);
          startTransition(() => {
            router.replace(pathname, { locale: next });
          });
        }}
      >
        {locales.map((value) => (
          <DropdownMenuRadioItem key={value} value={value} lang={value}>
            {tl(value)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{tt("label")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={mounted ? (theme ?? "system") : "system"}
        onValueChange={setTheme}
      >
        {themes.map((value) => (
          <DropdownMenuRadioItem key={value} value={value}>
            {tt(value)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </>
  );
}

/** Compact "Español ▾" trigger for the pages without the panel's account menu. */
export function PreferencesMenu() {
  const t = useTranslations("locale");
  const locale = localeSchema.parse(useLocale());
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-primary-soft/70 hover:text-foreground data-[state=open]:bg-primary-soft/70">
        <Languages aria-hidden="true" className="size-4" />
        {t(locale)}
        <ChevronDown aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <PreferenceItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
