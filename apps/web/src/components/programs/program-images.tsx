"use client";

import type { ProgramImageKind } from "@fidelly/domain";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useActionErrors } from "@/components/form";
import { ImageUpload } from "@/components/settings/image-upload";
import { useRouter } from "@/i18n/navigation";
import { changeProgramImageAction } from "@/server/actions/programs";

function ProgramImage({
  programId,
  kind,
  url,
  disabled,
}: {
  readonly programId: string;
  readonly kind: ProgramImageKind;
  readonly url: string | null;
  readonly disabled: boolean;
}) {
  const t = useTranslations("programs.images");
  const router = useRouter();
  const { execute, result, isPending, hasSucceeded } = useAction(changeProgramImageAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  return (
    <ImageUpload
      label={t(`${kind}.label`)}
      hint={t(`${kind}.hint`)}
      currentUrl={url}
      pending={isPending || disabled}
      error={formError}
      succeeded={hasSucceeded}
      onUpload={(file) => {
        execute({ programId, kind, file });
      }}
      onRemove={() => {
        execute({ programId, kind, file: null });
      }}
    />
  );
}

export function ProgramImages({
  programId,
  logoUrl,
  coverUrl,
  disabled,
}: {
  readonly programId: string;
  readonly logoUrl: string | null;
  readonly coverUrl: string | null;
  readonly disabled: boolean;
}) {
  return (
    <div className="grid gap-6">
      <ProgramImage programId={programId} kind="logo" url={logoUrl} disabled={disabled} />
      <ProgramImage programId={programId} kind="cover" url={coverUrl} disabled={disabled} />
    </div>
  );
}
