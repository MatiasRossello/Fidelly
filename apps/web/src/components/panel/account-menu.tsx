"use client";

import { localeSchema } from "@fidelly/domain";
import { Avatar } from "@fidelly/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useLocale, useTranslations } from "next-intl";
import { PreferenceItems } from "@/components/preferences-menu";
import { signOut } from "@/server/actions/auth";

/** Who is signed in to the panel. */
export interface Account {
  readonly name: string;
  readonly email: string;
}

/**
 * The owner's menu: who is signed in, then language, theme and sign-out in one place (radio
 * items, so the keyboard and screen readers get the choices and the current one). `compact` is the avatar-only trigger of
 * the phone header.
 */
export function AccountMenu({
  account,
  compact = false,
}: {
  readonly account: Account;
  readonly compact?: boolean;
}) {
  const t = useTranslations("nav");
  const ta = useTranslations("auth");
  const locale = localeSchema.parse(useLocale());
  const exit = useAction(signOut);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={
          compact
            ? "rounded-full"
            : "flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-primary-soft/60 data-[state=open]:bg-primary-soft/60"
        }
      >
        {/* The accessible name keeps the visible text (WCAG 2.5.3): "Tu cuenta" plus it. */}
        <span className="sr-only">{t("account")}</span>
        <Avatar
          name={account.name}
          size={compact ? "sm" : "default"}
          tone="primary"
          decorative={!compact}
        />
        {compact ? null : (
          <>
            <span className="grid min-w-0 flex-1">
              <span className="truncate text-sm font-semibold">{account.name}</span>
              <span className="truncate text-xs text-muted-foreground">{account.email}</span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="size-4 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"}>
        {compact ? (
          <>
            <DropdownMenuLabel className="grid font-normal">
              <span className="truncate font-semibold">{account.name}</span>
              <span className="truncate text-xs text-muted-foreground">{account.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <PreferenceItems />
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
