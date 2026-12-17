"use client";

import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { FormMessage } from "@/components/form";

/**
 * PNG upload with preview of the current image. The server checks the real bytes; the
 * browser checks only type and size to give a quick answer.
 */
export function ImageUpload({
  label,
  hint,
  currentUrl,
  pending,
  error,
  succeeded,
  onUpload,
  onRemove,
}: {
  readonly label: string;
  readonly hint?: string;
  readonly currentUrl: string | null;
  readonly pending: boolean;
  readonly error: string | null;
  readonly succeeded: boolean;
  readonly onUpload: (file: File) => void;
  readonly onRemove: () => void;
}) {
  const t = useTranslations("images");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-20 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-elevated">
          {currentUrl ? (
            // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUrl}
              alt={t("currentAlt", { label })}
              className="size-full object-contain"
            />
          ) : (
            <span className="px-2 text-center text-xs text-muted-foreground">{t("none")}</span>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={id}>{label}</Label>
          <input
            ref={input}
            id={id}
            type="file"
            accept="image/png"
            aria-describedby={hint ? `${id}-hint` : undefined}
            disabled={pending}
            className="text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-primary-soft file:px-3 file:py-2 file:font-medium file:text-primary-soft-foreground"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.type !== "image/png") {
                setLocalError(t("notPng"));
                return;
              }
              if (file.size > 1024 * 1024) {
                setLocalError(t("tooLarge"));
                return;
              }
              setLocalError(null);
              onUpload(file);
              event.target.value = "";
            }}
          />
          {hint ? (
            <p id={`${id}-hint`} className="text-sm text-muted-foreground">
              {hint}
            </p>
          ) : null}
        </div>
        {currentUrl ? (
          <Button type="button" variant="outline" disabled={pending} onClick={onRemove}>
            {t("remove")}
          </Button>
        ) : null}
      </div>
      {(localError ?? error) ? <FormMessage tone="error">{localError ?? error}</FormMessage> : null}
      {succeeded && !error && !localError ? (
        <FormMessage tone="success">{t("saved")}</FormMessage>
      ) : null}
    </div>
  );
}
