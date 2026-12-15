"use client";

import type { ProgramStatus } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { programPath } from "@/lib/paths";
import {
  activateProgramAction,
  archiveProgramAction,
  duplicateProgramAction,
} from "@/server/actions/programs";

/** Activate, archive and duplicate. Activating and archiving ask for confirmation. */
export function ProgramActions({
  programId,
  name,
  status,
}: {
  readonly programId: string;
  readonly name: string;
  readonly status: ProgramStatus;
}) {
  const t = useTranslations("programs.actions");
  const router = useRouter();
  const refresh = () => {
    router.refresh();
  };
  const activate = useAction(activateProgramAction, { onSuccess: refresh });
  const archive = useAction(archiveProgramAction, { onSuccess: refresh });
  const duplicate = useAction(duplicateProgramAction, {
    onSuccess: ({ data }) => {
      router.push(programPath(data.id));
    },
  });
  const errors = [
    useActionErrors(activate.result).formError,
    useActionErrors(archive.result).formError,
    useActionErrors(duplicate.result).formError,
  ].filter((message): message is string => message !== null);
  const pending = activate.isPending || archive.isPending || duplicate.isPending;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {status === "draft" ? (
          <ConfirmDialog
            trigger={t("activate")}
            title={t("activateTitle", { name })}
            description={t("activateBody")}
            confirmLabel={t("activateConfirm")}
            pending={pending}
            onConfirm={() => {
              activate.execute({ programId });
            }}
          />
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => {
            duplicate.execute({ programId, name: t("copyName", { name }).slice(0, 60) });
          }}
        >
          {t("duplicate")}
        </Button>
        {status === "archived" ? null : (
          <ConfirmDialog
            trigger={t("archive")}
            title={t("archiveTitle", { name })}
            description={t("archiveBody")}
            confirmLabel={t("archiveConfirm")}
            destructive
            pending={pending}
            onConfirm={() => {
              archive.execute({ programId });
            }}
          />
        )}
      </div>
      <div aria-live="polite" className="grid gap-2">
        {errors.map((message) => (
          <FormMessage key={message} tone="error">
            {message}
          </FormMessage>
        ))}
      </div>
    </div>
  );
}
