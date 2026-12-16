"use client";

import { businessCategories } from "@fidelly/domain";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { useTranslations } from "next-intl";
import { useId } from "react";

/** Business category ("rubro") picker for sign-up and onboarding. */
export function CategoryField({ error }: { readonly error?: string | null }) {
  const t = useTranslations("auth");
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("category")}</Label>
      <NativeSelect
        id={id}
        name="category"
        required
        defaultValue=""
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ")}
        className="w-full [&_select]:h-11 [&_select]:text-base"
      >
        <NativeSelectOption value="" disabled>
          {t("categoryPlaceholder")}
        </NativeSelectOption>
        {businessCategories.map((category) => (
          <NativeSelectOption key={category} value={category}>
            {t(`categories.${category}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <p id={hintId} className="text-sm text-muted-foreground">
        {t("categoryHint")}
      </p>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
