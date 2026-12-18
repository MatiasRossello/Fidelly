"use client";

import type { ProgramImageKind } from "@fidelly/domain";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { changeProgramImageAction } from "@/server/actions/programs";

const MAX_BYTES = 1024 * 1024;

/**
 * One image of the card as a tile: tapping it picks a PNG (the file input is inside, visually
 * hidden), a small × removes it. The server checks the real bytes; this checks type and size.
 */
function ImageTile({
  programId,
  kind,
  url,
  disabled,
  hintId,
}: {
  readonly programId: string;
  readonly kind: ProgramImageKind;
  readonly url: string | null;
  readonly disabled: boolean;
  readonly hintId: string;
}) {
  const t = useTranslations("programs.images");
  const images = useTranslations("images");
  const router = useRouter();
  const [localError, setLocalError] = useState<string | null>(null);
  const { execute, result, isPending } = useAction(changeProgramImageAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  const error = localError ?? formError;
  const label = t(`${kind}.short`);
  const busy = isPending || disabled;
  return (
    <div className="grid content-start gap-1.5">
      <div className="relative w-fit">
        <label
          className={`relative grid place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-elevated text-muted-foreground transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
            kind === "cover" ? "h-24 w-40" : "size-24"
          } ${busy ? "opacity-60" : "cursor-pointer hover:border-primary hover:text-primary"}`}
        >
          <input
            type="file"
            accept="image/png"
            aria-label={url ? t(`${kind}.change`) : t(`${kind}.add`)}
            aria-describedby={hintId}
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (file.type !== "image/png") {
                setLocalError(images("notPng"));
                return;
              }
              if (file.size > MAX_BYTES) {
                setLocalError(images("tooLarge"));
                return;
              }
              setLocalError(null);
              execute({ programId, kind, file });
            }}
          />
          {url ? (
            // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="size-full object-contain" />
          ) : (
            <ImagePlus aria-hidden="true" className="size-7" />
          )}
          {isPending ? (
            <span className="absolute inset-0 grid place-items-center bg-surface/70">
              <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-primary" />
            </span>
          ) : null}
        </label>
        {url && !busy ? (
          <button
            type="button"
            aria-label={t(`${kind}.remove`)}
            onClick={() => {
              setLocalError(null);
              execute({ programId, kind, file: null });
            }}
            className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-foreground text-background shadow-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      <span className="text-sm font-medium">{label}</span>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
    </div>
  );
}

/** Logo and cover of the program's card; they save on their own, without the save bar. */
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
  const t = useTranslations("programs.images");
  const hintId = useId();
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-4">
        <ImageTile
          programId={programId}
          kind="logo"
          url={logoUrl}
          disabled={disabled}
          hintId={hintId}
        />
        <ImageTile
          programId={programId}
          kind="cover"
          url={coverUrl}
          disabled={disabled}
          hintId={hintId}
        />
      </div>
      <p id={hintId} className="text-xs text-muted-foreground">
        {t("hint")}
      </p>
    </div>
  );
}
