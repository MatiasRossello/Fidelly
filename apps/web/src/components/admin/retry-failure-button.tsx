"use client";

import { Button } from "@fidelly/ui/components/button";
import { RotateCw } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { FormMessage, useActionErrors } from "@/components/form";
import { retryJobFailureAction } from "@/server/actions/admin";

/** Enqueues one failed job again; the list refreshes once it is resolved. */
export function RetryFailureButton({
  failureId,
  label,
}: {
  readonly failureId: number;
  /** Names the failure for screen readers: several "Retry" buttons share the page. */
  readonly label: string;
}) {
  const t = useTranslations("admin.failures");
  const retry = useAction(retryJobFailureAction);
  const { formError } = useActionErrors(retry.result);
  return (
    <div className="grid justify-items-start gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={retry.isPending}
        aria-label={`${t("retry")} ${label}`}
        onClick={() => {
          retry.execute({ failureId });
        }}
      >
        <RotateCw aria-hidden="true" />
        {t("retry")}
      </Button>
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      {retry.hasSucceeded ? <FormMessage tone="success">{t("retried")}</FormMessage> : null}
    </div>
  );
}
