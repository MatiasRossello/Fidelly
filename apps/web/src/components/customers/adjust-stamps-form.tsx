"use client";

import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { adjustStampsAction } from "@/server/actions/cards";

/** Manual adjustment with a mandatory reason (CLAUDE.md §2.3); it lands in the activity log. */
export function AdjustStampsForm({ cardId }: { readonly cardId: string }) {
  const t = useTranslations("customers.adjust");
  const refusals = useTranslations("scanner.refusals");
  const router = useRouter();
  const reasonId = useId();
  // One key per intended adjustment: a double submit repeats it, a success renews it.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const adjust = useAction(adjustStampsAction, {
    onSuccess: ({ data }) => {
      if (data.ok) {
        setKey(crypto.randomUUID());
        router.refresh();
      }
    },
  });
  const { formError } = useActionErrors(adjust.result);
  const answer = adjust.result.data;

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    adjust.execute({
      cardId,
      idempotencyKey: key,
      delta: Number(formValue(form, "delta")),
      reason: formValue(form, "reason"),
    });
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4" aria-describedby={`${reasonId}-hint`}>
      <Field
        name="delta"
        type="number"
        inputMode="numeric"
        min={-30}
        max={30}
        step={1}
        required
        label={t("delta")}
        hint={t("deltaHint")}
      />
      <div className="grid gap-1.5">
        <Label htmlFor={reasonId}>{t("reason")}</Label>
        <Textarea id={reasonId} name="reason" required minLength={3} maxLength={200} />
        <p id={`${reasonId}-hint`} className="text-sm text-muted-foreground">
          {t("reasonHint")}
        </p>
      </div>
      <div aria-live="polite" className="grid gap-2">
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
        {answer?.ok === false ? (
          <FormMessage tone="error">{refusals(answer.code, { minutes: 1 })}</FormMessage>
        ) : null}
        {answer?.ok === true ? (
          <FormMessage tone="success">
            {t("saved", { stamps: answer.card.stamps, required: answer.card.stampsRequired })}
          </FormMessage>
        ) : null}
      </div>
      <Button type="submit" className="w-fit" disabled={adjust.isPending}>
        {t("submit")}
      </Button>
    </form>
  );
}
