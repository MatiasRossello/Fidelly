"use client";

import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useActionErrors } from "@/components/form";
import { ImageUpload } from "@/components/settings/image-upload";
import { assetUrl } from "@/lib/assets";
import { changeBusinessLogoAction } from "@/server/actions/business";

export function BusinessLogo({ logoPath }: { readonly logoPath: string | null }) {
  const t = useTranslations("settings.business");
  const router = useRouter();
  const { execute, result, isPending, hasSucceeded } = useAction(changeBusinessLogoAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  return (
    <ImageUpload
      label={t("logo")}
      hint={t("logoHint")}
      currentUrl={logoPath ? assetUrl(logoPath) : null}
      pending={isPending}
      error={formError}
      succeeded={hasSucceeded}
      onUpload={(file) => {
        execute({ file });
      }}
      onRemove={() => {
        execute({ file: null });
      }}
    />
  );
}
