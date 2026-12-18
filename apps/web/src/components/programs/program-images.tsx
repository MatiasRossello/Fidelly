"use client";

import type { ProgramImageKind } from "@fidelly/domain";
import { ImagePlus, LoaderCircle, Pencil, X } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useState, type ChangeEvent } from "react";
import { FormMessage, useActionErrors } from "@/components/form";
import { useRouter } from "@/i18n/navigation";
import { changeProgramImageAction } from "@/server/actions/programs";

const MAX_BYTES = 1024 * 1024;

/** The program's own images (logo and cover), saved on their own, without the save bar. */
export interface ProgramImagesInput {
  readonly programId: string;
  /** The program's own logo; without one the pass shows the business logo. */
  readonly ownLogoUrl: string | null;
  readonly coverUrl: string | null;
}

/**
 * Picks or removes one image. The server checks the real bytes; this checks type and size.
 */
function useProgramImage(programId: string, kind: ProgramImageKind) {
  const images = useTranslations("images");
  const router = useRouter();
  const [localError, setLocalError] = useState<string | null>(null);
  const { execute, result, isPending } = useAction(changeProgramImageAction, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const { formError } = useActionErrors(result);
  return {
    pending: isPending,
    error: localError ?? formError,
    pick: (event: ChangeEvent<HTMLInputElement>) => {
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
    },
    remove: () => {
      setLocalError(null);
      execute({ programId, kind, file: null });
    },
  };
}

function Busy() {
  return (
    <span className="absolute inset-0 grid place-items-center rounded-[inherit] bg-black/40">
      <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-white" />
    </span>
  );
}

/**
 * The logo inside the card preview, tapped to change it (the file input is inside, visually
 * hidden). It wears the card's colours, with a dashed outline and a small pencil.
 */
export function PassLogoEditor({
  images,
  logoUrl,
  alt,
}: {
  readonly images: ProgramImagesInput;
  /** What the pass shows: the program's logo or else the business one. */
  readonly logoUrl: string | null;
  readonly alt: string;
}) {
  const t = useTranslations("programs.images");
  const logo = useProgramImage(images.programId, "logo");
  return (
    <span className="relative flex items-center gap-1">
      <label
        className={`relative grid h-9 min-w-9 place-items-center rounded-md outline-1 outline-current/45 outline-dashed outline-offset-2 transition-[outline-color] has-focus-visible:outline-2 has-focus-visible:outline-solid ${
          logo.pending ? "" : "cursor-pointer hover:outline-current"
        }`}
      >
        <input
          type="file"
          accept="image/png"
          aria-label={logoUrl ? t("logo.change") : t("logo.add")}
          disabled={logo.pending}
          className="sr-only"
          onChange={logo.pick}
        />
        {logoUrl ? (
          // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={alt} className="h-9 w-auto max-w-24 object-contain" />
        ) : (
          <ImagePlus aria-hidden="true" className="size-5 opacity-80" />
        )}
        <Pencil
          aria-hidden="true"
          className="absolute -right-2 -bottom-2 size-4 rounded-full bg-white p-0.5 text-black shadow"
        />
        {logo.pending ? <Busy /> : null}
      </label>
      {images.ownLogoUrl && !logo.pending ? (
        <button
          type="button"
          aria-label={t("logo.remove")}
          onClick={logo.remove}
          className="absolute -top-2.5 -left-2.5 grid size-5 place-items-center rounded-full bg-white text-black shadow outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X aria-hidden="true" className="size-3" />
        </button>
      ) : null}
      {logo.error ? (
        <span
          role="alert"
          className="absolute top-full left-0 z-10 mt-3 w-52 rounded-lg bg-surface-elevated p-2 text-xs font-medium text-destructive shadow-raised"
        >
          {logo.error}
        </span>
      ) : null}
    </span>
  );
}

/** The cover (Google Wallet only) as a tile to pick it, with a small × to remove it. */
export function CoverEditor({ images }: { readonly images: ProgramImagesInput }) {
  const t = useTranslations("programs.images");
  const cover = useProgramImage(images.programId, "cover");
  const url = images.coverUrl;
  return (
    <div className="grid gap-2">
      <div className="relative w-fit">
        <label
          className={`relative grid h-32 w-60 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-elevated text-muted-foreground transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
            cover.pending ? "opacity-60" : "cursor-pointer hover:border-primary hover:text-primary"
          }`}
        >
          <input
            type="file"
            accept="image/png"
            aria-label={url ? t("cover.change") : t("cover.add")}
            disabled={cover.pending}
            className="sr-only"
            onChange={cover.pick}
          />
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus aria-hidden="true" className="size-7" />
          )}
          {cover.pending ? <Busy /> : null}
        </label>
        {url && !cover.pending ? (
          <button
            type="button"
            aria-label={t("cover.remove")}
            onClick={cover.remove}
            className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-foreground text-background shadow-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{t("coverHint")}</p>
      {cover.error ? <FormMessage tone="error">{cover.error}</FormMessage> : null}
    </div>
  );
}
