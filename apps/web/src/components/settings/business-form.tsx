"use client";

import {
  businessSettingsSchema,
  contrastRatio,
  meetsAA,
  type BusinessSettings,
  type Locale,
} from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, type SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { ColorField } from "@/components/settings/color-field";
import { issuesByPath, hasIssueUnder } from "@/lib/issues";
import { updateBusinessSettingsAction } from "@/server/actions/business";

function readForm(form: FormData) {
  return {
    name: formValue(form, "name"),
    // Only the <select> options can be submitted; the schema still checks it.
    defaultLocale: formValue(form, "defaultLocale") as Locale,
    brandPrimary: formValue(form, "brandPrimary"),
    brandSecondary: formValue(form, "brandSecondary"),
    contact: {
      email: formValue(form, "email"),
      phone: formValue(form, "phone"),
      website: formValue(form, "website"),
      instagram: formValue(form, "instagram"),
    },
  };
}

/** Ajustes → Comercio. Validated in the browser with the domain schema, then on the server. */
export function BusinessForm({ settings }: { readonly settings: BusinessSettings }) {
  const t = useTranslations("settings.business");
  const router = useRouter();
  const localeId = useId();
  const [issues, setIssues] = useState(new Map<string, string>());
  const [primary, setPrimary] = useState<string>(settings.brandPrimary);
  const { execute, result, isPending, hasSucceeded } = useAction(updateBusinessSettingsAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  const fieldError = (path: string, key: string) =>
    hasIssueUnder(issues, path) ? t(`errors.${key}`) : null;
  const primaryContrast = /^#[0-9a-f]{6}$/i.test(primary)
    ? contrastRatio("#FFFFFF", primary)
    : null;

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const input = readForm(new FormData(event.currentTarget));
        const parsed = businessSettingsSchema.safeParse(input);
        setIssues(parsed.success ? new Map() : issuesByPath(parsed.error));
        // The server parses again (and transforms); send what the owner typed.
        if (parsed.success) execute(input);
      }}
    >
      {hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-semibold">{t("identityTitle")}</legend>
        <Field
          name="name"
          label={t("name")}
          autoComplete="organization"
          defaultValue={settings.name}
          required
          maxLength={80}
          error={fieldError("name", "name")}
        />
        <div className="grid gap-1.5">
          <Label htmlFor={localeId}>{t("locale")}</Label>
          <NativeSelect
            id={localeId}
            name="defaultLocale"
            defaultValue={settings.defaultLocale}
            className="w-full [&_select]:h-11 [&_select]:text-base"
          >
            <NativeSelectOption value="es">{t("locales.es")}</NativeSelectOption>
            <NativeSelectOption value="en">{t("locales.en")}</NativeSelectOption>
          </NativeSelect>
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-semibold">{t("brandTitle")}</legend>
        <p className="text-sm text-muted-foreground">{t("brandHint")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <ColorField
            name="brandPrimary"
            label={t("brandPrimary")}
            defaultValue={settings.brandPrimary}
            onChange={setPrimary}
            error={fieldError("brandPrimary", "color")}
          />
          <ColorField
            name="brandSecondary"
            label={t("brandSecondary")}
            defaultValue={settings.brandSecondary}
            error={fieldError("brandSecondary", "color")}
          />
        </div>
        {primaryContrast !== null && !meetsAA("#FFFFFF", primary) ? (
          <p
            role="status"
            className="rounded-lg border border-border bg-accent-soft px-3 py-2 text-sm text-accent-soft-foreground"
          >
            {t("contrastWarning", { ratio: primaryContrast.toFixed(1) })}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-lg font-semibold">{t("contactTitle")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="email"
            type="email"
            label={t("email")}
            autoComplete="email"
            defaultValue={settings.contact.email ?? ""}
            error={fieldError("contact.email", "email")}
          />
          <Field
            name="phone"
            type="tel"
            label={t("phone")}
            autoComplete="tel"
            defaultValue={settings.contact.phone ?? ""}
            error={fieldError("contact.phone", "phone")}
          />
          <Field
            name="website"
            type="url"
            label={t("website")}
            hint={t("websiteHint")}
            autoComplete="url"
            defaultValue={settings.contact.website ?? ""}
            error={fieldError("contact.website", "website")}
          />
          <Field
            name="instagram"
            label={t("instagram")}
            hint={t("instagramHint")}
            defaultValue={settings.contact.instagram ?? ""}
            error={fieldError("contact.instagram", "instagram")}
          />
        </div>
      </fieldset>

      <Button type="submit" className="w-fit" disabled={isPending}>
        {t("submit")}
      </Button>
    </form>
  );
}
