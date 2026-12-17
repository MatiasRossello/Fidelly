"use client";

import { localeSchema } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { LogOut } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useLocale, useTranslations } from "next-intl";
import { signOut } from "@/server/actions/auth";

/** Plain sign-out button, for screens without the owner's account menu. */
export function SignOutButton({ variant = "outline" }: { readonly variant?: "outline" | "ghost" }) {
  const t = useTranslations("auth");
  const locale = localeSchema.parse(useLocale());
  const exit = useAction(signOut);
  return (
    <Button
      type="button"
      variant={variant}
      disabled={exit.isPending}
      onClick={() => {
        exit.execute({ locale });
      }}
    >
      <LogOut aria-hidden="true" />
      {t("signOut")}
    </Button>
  );
}
