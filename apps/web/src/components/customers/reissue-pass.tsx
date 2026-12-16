"use client";

import { Button } from "@fidelly/ui/components/button";
import { Smartphone } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { FormMessage, useActionErrors } from "@/components/form";
import { reissuePassAction } from "@/server/actions/cards";

/**
 * Reissue a lost pass (CLAUDE.md §2.7): the owner picks the customer's phone, and a QR shows up
 * for the customer to scan here, at the counter. It works for ten minutes.
 */
export function ReissuePass({ cardId }: { readonly cardId: string }) {
  const t = useTranslations("customers.reissue");
  const reissue = useAction(reissuePassAction);
  const { formError } = useActionErrors(reissue.result);
  const shown = reissue.result.data;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {(["google", "apple"] as const).map((platform) => (
          <Button
            key={platform}
            type="button"
            variant="outline"
            disabled={reissue.isPending}
            onClick={() => {
              reissue.execute({ cardId, platform });
            }}
          >
            <Smartphone aria-hidden="true" />
            {t(platform)}
          </Button>
        ))}
      </div>
      <div aria-live="polite" className="grid gap-3">
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
        {shown ? (
          <figure className="grid w-fit gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={shown.qr}
              alt={t("qrAlt")}
              width={256}
              height={256}
              className="rounded-lg border border-border bg-white"
            />
            <figcaption className="max-w-64 text-sm text-muted-foreground">
              {t("qrCaption", { minutes: shown.expiresInMinutes })}
            </figcaption>
            <a
              href={shown.url}
              className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("openLink")}
            </a>
          </figure>
        ) : null}
      </div>
    </div>
  );
}
