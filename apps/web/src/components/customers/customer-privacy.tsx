"use client";

import { Button } from "@fidelly/ui/components/button";
import { FileDown } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { downloadText, todayStamp } from "@/lib/download";
import { paths } from "@/lib/paths";
import { eraseCustomerAction, exportCustomerDataAction } from "@/server/actions/customers";

/** Copy of the customer's data and erasure on request (Ley 25.326, CLAUDE.md §2.7, §6.9). */
export function CustomerPrivacy({
  customerId,
  name,
}: {
  readonly customerId: string;
  readonly name: string;
}) {
  const t = useTranslations("customers.profile");
  const router = useRouter();
  const exporter = useAction(exportCustomerDataAction, {
    onSuccess: ({ data }) => {
      downloadText(data.json, `cliente-${todayStamp()}.json`, "application/json");
    },
  });
  const eraser = useAction(eraseCustomerAction, {
    onSuccess: () => {
      router.push(`${paths.customers}?borrado=1`);
    },
  });
  const exportErrors = useActionErrors(exporter.result);
  const eraseErrors = useActionErrors(eraser.result);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t("dataBody")}</p>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={exporter.isPending}
          onClick={() => {
            exporter.execute({ customerId });
          }}
        >
          <FileDown aria-hidden="true" />
          {t("exportData")}
        </Button>
        <ConfirmDialog
          trigger={t("erase")}
          title={t("eraseTitle", { name })}
          description={t("eraseBody")}
          confirmLabel={t("eraseConfirm")}
          destructive
          pending={eraser.isPending}
          onConfirm={() => {
            eraser.execute({ customerId });
          }}
        />
      </div>
      <div aria-live="polite" className="grid gap-2">
        {exportErrors.formError ? (
          <FormMessage tone="error">{exportErrors.formError}</FormMessage>
        ) : null}
        {exporter.hasSucceeded ? <FormMessage tone="success">{t("exportDone")}</FormMessage> : null}
        {eraseErrors.formError ? (
          <FormMessage tone="error">{eraseErrors.formError}</FormMessage>
        ) : null}
      </div>
    </div>
  );
}
