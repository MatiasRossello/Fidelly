"use client";

import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { archiveBranchAction } from "@/server/actions/branches";

export function ArchiveBranch({
  branchId,
  name,
}: {
  readonly branchId: string;
  readonly name: string;
}) {
  const t = useTranslations("branches.archive");
  const router = useRouter();
  const { execute, result, isPending } = useAction(archiveBranchAction, {
    onSuccess: () => {
      router.push(paths.branches);
    },
  });
  const { formError } = useActionErrors(result);
  return (
    <div className="grid gap-3">
      <ConfirmDialog
        trigger={t("button")}
        title={t("confirmTitle", { name })}
        description={t("confirmBody")}
        confirmLabel={t("confirm")}
        destructive
        triggerClassName="w-fit"
        pending={isPending}
        onConfirm={() => {
          execute({ branchId });
        }}
      />
      <div aria-live="polite">
        {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      </div>
    </div>
  );
}
