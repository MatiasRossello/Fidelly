"use client";

import type { CustomerFilters } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Download } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { FormMessage, useActionErrors } from "@/components/form";
import { downloadText, todayStamp } from "@/lib/download";
import { exportCustomersAction } from "@/server/actions/customers";

/** CSV of the customers with the filters on screen (CLAUDE.md §7). Audited on the server. */
export function ExportCustomers({ filters }: { readonly filters: CustomerFilters }) {
  const t = useTranslations("customers.export");
  const exporter = useAction(exportCustomersAction, {
    onSuccess: ({ data }) => {
      downloadText(data.csv, `clientes-${todayStamp()}.csv`, "text/csv;charset=utf-8");
    },
  });
  const { formError } = useActionErrors(exporter.result);
  const count = exporter.result.data?.count;
  return (
    <div className="grid justify-items-start gap-1.5 sm:justify-items-end">
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={exporter.isPending}
        onClick={() => {
          exporter.execute(filters);
        }}
      >
        <Download aria-hidden="true" />
        {exporter.isPending ? t("busy") : t("button")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
      <div aria-live="polite">
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
        {count !== undefined && !exporter.isPending ? (
          <FormMessage tone="success">{t("done", { count })}</FormMessage>
        ) : null}
      </div>
    </div>
  );
}
