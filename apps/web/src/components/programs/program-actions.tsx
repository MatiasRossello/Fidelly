"use client";

import type { ProgramStatus } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@fidelly/ui/components/dropdown-menu";
import { Archive, Copy, Ellipsis, QrCode } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { programPath } from "@/lib/paths";
import {
  activateProgramAction,
  archiveProgramAction,
  duplicateProgramAction,
} from "@/server/actions/programs";
import { showProgramView } from "./program-views";

function Errors({ messages }: { readonly messages: readonly (string | null)[] }) {
  return (
    <div aria-live="polite" className="grid gap-2 empty:hidden">
      {messages
        .filter((message): message is string => message !== null)
        .map((message) => (
          <FormMessage key={message} tone="error">
            {message}
          </FormMessage>
        ))}
    </div>
  );
}

/** "Activar", with its confirmation. Once active, the page opens on the QR to share it. */
export function ActivateButton({
  programId,
  name,
  className,
}: {
  readonly programId: string;
  readonly name: string;
  readonly className?: string;
}) {
  const t = useTranslations("programs.actions");
  const router = useRouter();
  const activate = useAction(activateProgramAction, {
    onSuccess: () => {
      router.replace(`${programPath(programId)}?vista=compartir`, { scroll: false });
    },
  });
  return (
    <div className="grid justify-items-end gap-2">
      <ConfirmDialog
        trigger={t("activate")}
        triggerVariant="default"
        triggerClassName={className}
        title={t("activateTitle", { name })}
        description={t("activateBody")}
        confirmLabel={t("activateConfirm")}
        pending={activate.isPending}
        onConfirm={() => {
          activate.execute({ programId });
        }}
      />
      <Errors messages={[useActionErrors(activate.result).formError]} />
    </div>
  );
}

/**
 * The program's actions in its header: the one that matters now as a button (activate a draft,
 * share an active one, duplicate an archived one) and the rest in a "⋯" menu.
 */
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
  const [archiving, setArchiving] = useState(false);
  const archive = useAction(archiveProgramAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const duplicate = useAction(duplicateProgramAction, {
    onSuccess: ({ data }) => {
      router.push(programPath(data.id));
    },
  });
  const pending = archive.isPending || duplicate.isPending;
  const runDuplicate = () => {
    duplicate.execute({ programId, name: t("copyName", { name }).slice(0, 60) });
  };
  const errors = [
    useActionErrors(archive.result).formError,
    useActionErrors(duplicate.result).formError,
  ];

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex items-center gap-2">
        {status === "draft" ? <ActivateButton programId={programId} name={name} /> : null}
        {status === "active" ? (
          <Button
            type="button"
            onClick={() => {
              showProgramView("compartir");
            }}
          >
            <QrCode aria-hidden="true" />
            {t("share")}
          </Button>
        ) : null}
        {status === "archived" ? (
          <Button type="button" disabled={pending} onClick={runDuplicate}>
            <Copy aria-hidden="true" />
            {t("duplicate")}
          </Button>
        ) : (
          // Not modal: the rest of the page stays readable to assistive tech while it is open.
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              aria-label={t("more")}
              disabled={pending}
              className="grid size-11 place-items-center rounded-full border border-border bg-surface text-foreground transition-colors data-[state=open]:bg-primary-soft"
            >
              <Ellipsis aria-hidden="true" className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem className="min-h-11 gap-3" onSelect={runDuplicate}>
                <Copy aria-hidden="true" className="size-4" />
                {t("duplicate")}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11 gap-3 text-destructive focus:text-destructive"
                onSelect={() => {
                  setArchiving(true);
                }}
              >
                <Archive aria-hidden="true" className="size-4" />
                {t("archive")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <ConfirmDialog
        open={archiving}
        onOpenChange={setArchiving}
        title={t("archiveTitle", { name })}
        description={t("archiveBody")}
        confirmLabel={t("archiveConfirm")}
        destructive
        pending={pending}
        onConfirm={() => {
          archive.execute({ programId });
        }}
      />
      <Errors messages={errors} />
    </div>
  );
}
