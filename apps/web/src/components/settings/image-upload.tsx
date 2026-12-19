"use client";

import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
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
  const [dragging, setDragging] = useState(false);
  const accept = (file: File) => {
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
  };
  // A file picked before the page finished loading fired its change before React listened:
  // upload it once React takes over, instead of losing it.
  const acceptRef = useRef(accept);
  useEffect(() => {
    acceptRef.current = accept;
  });
  useEffect(() => {
    const field = input.current;
    const early = field?.files?.[0];
    if (field && early) {
      acceptRef.current(early);
      field.value = "";
    }
  }, []);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file && !pending) accept(file);
          }}
          className={`flex size-20 items-center justify-center overflow-hidden rounded-xl border bg-surface-elevated transition-colors ${
            dragging ? "border-2 border-dashed border-primary bg-primary-soft" : "border-border"
          }`}
        >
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
        <div className="relative grid gap-1.5">
          <Label htmlFor={id}>{label}</Label>
          <input
            ref={input}
            id={id}
            type="file"
            accept="image/png"
            aria-describedby={`${id}-hint`}
            disabled={pending}
            tabIndex={-1}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              accept(file);
              event.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            <Upload aria-hidden="true" />
            {currentUrl ? t("change") : t("upload")}
          </Button>
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint ? `${hint} ` : ""}
            {t("dropHint")}
          </p>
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
