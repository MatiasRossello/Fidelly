"use client";

import { businessCategories } from "@fidelly/domain";
import { Label } from "@fidelly/ui/components/label";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Choice } from "@/components/choice";

/** Business category ("rubro") picker for sign-up and onboarding. */
export function CategoryField({ error }: { readonly error?: string | null }) {
  const t = useTranslations("auth");
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("category")}</Label>
      <Choice
        id={id}
        name="category"
        placeholder={t("categoryPlaceholder")}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ")}
        options={businessCategories.map((category) => ({
          value: category,
          label: t(`categories.${category}`),
        }))}
      />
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
