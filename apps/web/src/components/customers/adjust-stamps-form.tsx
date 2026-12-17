"use client";

import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { Minus, Plus } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
import { FormMessage, formValue, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { adjustStampsAction } from "@/server/actions/cards";

const MAX_DELTA = 30;

/** Manual adjustment with a mandatory reason (CLAUDE.md §2.3); it lands in the activity log. */
export function AdjustStampsForm({ cardId }: { readonly cardId: string }) {
  const t = useTranslations("customers.adjust");
  const refusals = useTranslations("scanner.refusals");
  const router = useRouter();
  const reasonId = useId();
  const [delta, setDelta] = useState(0);
  // One key per intended adjustment: a double submit repeats it, a success renews it.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const adjust = useAction(adjustStampsAction, {
    onSuccess: ({ data }) => {
      if (data.ok) {
        setKey(crypto.randomUUID());
        setDelta(0);
        router.refresh();
      }
    },
  });
  const { formError } = useActionErrors(adjust.result);
  const answer = adjust.result.data;

  const step = (by: number) => {
    setDelta((current) => Math.max(-MAX_DELTA, Math.min(MAX_DELTA, current + by)));
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    adjust.execute({
      cardId,
      idempotencyKey: key,
      delta,
      reason: formValue(new FormData(event.currentTarget), "reason"),
    });
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div role="group" aria-label={t("delta")} className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-12 rounded-full"
          aria-label={t("less")}
          disabled={delta <= -MAX_DELTA}
          onClick={() => {
            step(-1);
          }}
        >
          <Minus aria-hidden="true" />
        </Button>
        <output
          aria-live="polite"
          className="min-w-12 text-center font-heading text-3xl font-extrabold tabular-nums"
        >
          {delta > 0 ? `+${delta}` : delta}
        </output>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-12 rounded-full"
          aria-label={t("more")}
          disabled={delta >= MAX_DELTA}
          onClick={() => {
            step(1);
          }}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={reasonId}>{t("reason")}</Label>
        <Textarea id={reasonId} name="reason" required minLength={3} maxLength={200} rows={2} />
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
      <Button type="submit" className="w-fit" disabled={adjust.isPending || delta === 0}>
        {t("submit")}
      </Button>
    </form>
  );
}
