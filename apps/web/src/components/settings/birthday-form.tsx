"use client";

import {
  BIRTHDAY_TEXT_MAX,
  birthdayBenefitSchema,
  type BirthdayBenefitSettings,
} from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Switch } from "@fidelly/ui/components/switch";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, type SubmitEvent } from "react";
import { Field, FormMessage, useActionErrors, useFocusFirstInvalid } from "@/components/form";
import { hasIssueUnder, issuesByPath } from "@/lib/issues";
import { updateBirthdayBenefitAction } from "@/server/actions/business";

/**
 * Ajustes → Comercio → Beneficio de cumpleaños (CLAUDE.md §2.4, ADR 0011): one benefit for the
 * whole business, the same all year.
 */
export function BirthdayForm({ initial }: { readonly initial: BirthdayBenefitSettings }) {
  const t = useTranslations("settings.business.birthday");
  const router = useRouter();
  const switchId = useId();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [text, setText] = useState(initial.text);
  const [validDays, setValidDays] = useState(String(initial.validDays));
  const [issues, setIssues] = useState(new Map<string, string>());
  const formRef = useFocusFirstInvalid(issues);
  const { execute, result, isPending, hasSucceeded } = useAction(updateBirthdayBenefitAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  const error = (path: string) => (hasIssueUnder(issues, path) ? t(`errors.${path}`) : null);
  return (
    <form
      ref={formRef}
      noValidate
      className="grid gap-4"
      onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const input = {
          enabled,
          text,
          validDays: validDays.trim() === "" ? Number.NaN : Number(validDays),
        };
        const parsed = birthdayBenefitSchema.safeParse(input);
        setIssues(parsed.success ? new Map() : issuesByPath(parsed.error));
        if (parsed.success) execute(input);
      }}
    >
      {hasSucceeded ? <FormMessage tone="success">{t("saved")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <div className="flex items-center gap-3">
        <Switch id={switchId} checked={enabled} onCheckedChange={setEnabled} />
        <Label htmlFor={switchId}>{t("enabled")}</Label>
      </div>
      {enabled ? (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field
            name="birthdayText"
            label={t("text")}
            hint={t("textHint")}
            value={text}
            maxLength={BIRTHDAY_TEXT_MAX}
            onChange={(event) => {
              setText(event.target.value);
            }}
            error={error("text")}
          />
          <Field
            name="birthdayValidDays"
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            label={t("validDays")}
            hint={t("validDaysHint")}
            value={validDays}
            onChange={(event) => {
              setValidDays(event.target.value);
            }}
            error={error("validDays")}
          />
        </div>
      ) : null}
      <Button type="submit" className="w-fit" disabled={isPending}>
        {t("save")}
      </Button>
    </form>
  );
}
