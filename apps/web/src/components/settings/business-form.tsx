"use client";

import { Button } from "@fidelly/ui/components/button";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { renameBusinessAction } from "@/server/actions/business";

export function BusinessForm({ name }: { readonly name: string }) {
  const t = useTranslations("settings.business");
  const auth = useTranslations("auth");
  const router = useRouter();
  const { execute, result, isPending, hasSucceeded } = useAction(renameBusinessAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError, fieldError } = useActionErrors(result);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        execute({ name: formValue(new FormData(event.currentTarget), "name") });
      }}
    >
      {hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="name"
        label={auth("businessName")}
        autoComplete="organization"
        defaultValue={name}
        required
        maxLength={80}
        error={fieldError("name") ? auth("errors.fields.businessName") : null}
      />
      <Button type="submit" className="w-fit" disabled={isPending}>
        {t("submit")}
      </Button>
    </form>
  );
}
