"use client";

import { Button } from "@fidelly/ui/components/button";
import { Minus, Plus } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { adjustStampsAction } from "@/server/actions/cards";

const MAX_DELTA = 30;

/** Manual adjustment: − and + around the amount, then save (it lands in the activity log). */
export function AdjustStampsForm({ cardId }: { readonly cardId: string }) {
  const t = useTranslations("customers.adjust");
  const refusals = useTranslations("scanner.refusals");
  const router = useRouter();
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

  return (
    <div className="grid gap-3">
      <div role="group" aria-label={t("delta")} className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 rounded-full"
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
          className="size-11 rounded-full"
          aria-label={t("more")}
          disabled={delta >= MAX_DELTA}
          onClick={() => {
            step(1);
          }}
        >
          <Plus aria-hidden="true" />
        </Button>
        <Button
          type="button"
          className="ml-auto h-11 rounded-full px-5"
          disabled={adjust.isPending || delta === 0}
          onClick={() => {
            adjust.execute({ cardId, idempotencyKey: key, delta });
          }}
        >
          {t("submit")}
        </Button>
      </div>
      {delta === 0 && answer === undefined ? (
        <p className="text-sm text-muted-foreground">{t("hint")}</p>
      ) : null}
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
    </div>
  );
}
