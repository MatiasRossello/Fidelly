"use client";

import { localeSchema, locales } from "@fidelly/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LocaleSelect() {
  const t = useTranslations("locale");
  const id = useId();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="text-muted-foreground">
        {t("label")}
      </label>
      <select
        id={id}
        value={locale}
        disabled={isPending}
        onChange={(event) => {
          const next = localeSchema.parse(event.target.value);
          startTransition(() => {
            router.replace(pathname, { locale: next });
          });
        }}
        className="h-9 rounded-md border border-input bg-surface px-2 text-foreground"
      >
        {locales.map((value) => (
          <option key={value} value={value} lang={value}>
            {t(value)}
          </option>
        ))}
      </select>
    </div>
  );
}
