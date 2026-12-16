"use client";

import { localeSchema, locales } from "@fidelly/domain";
import { Avatar } from "@fidelly/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { signOut } from "@/server/actions/auth";

const themes = ["system", "light", "dark"] as const;
const subscribeNoop = () => () => undefined;

/**
 * The owner's menu: language, theme and sign-out in one place (radio items, so the keyboard and
 * screen readers get the choices and the current one). `compact` is the avatar-only trigger of
 * the phone header.
 */
export function AccountMenu({
  businessName,
  compact = false,
}: {
  readonly businessName: string;
  readonly compact?: boolean;
}) {
  const t = useTranslations("nav");
  const tl = useTranslations("locale");
  const tt = useTranslations("theme");
  const ta = useTranslations("auth");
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
  const exit = useAction(signOut);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("account")}
        className={
          compact
            ? "rounded-full"
            : "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-primary-soft/60 data-[state=open]:bg-primary-soft/60"
        }
      >
        <Avatar name={businessName} size={compact ? "sm" : "default"} tone="primary" />
        {compact ? null : (
          <>
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-sm font-semibold">{businessName}</span>
              <span className="text-xs text-muted-foreground">{t("preferences")}</span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="size-4 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"}>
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
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={exit.isPending}
          onSelect={() => {
            exit.execute({ locale });
          }}
        >
          <LogOut aria-hidden="true" />
          {ta("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
