"use client";

import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

const TERMS_MAX = 2000;

/**
 * Terms and conditions: shown as text (new programs start from a generic one); tapping it opens
 * the box to change it. It opens by itself when the text has an error.
 */
export function TermsField({
  value,
  readOnly,
  error,
  onChange,
}: {
  readonly value: string;
  readonly readOnly: boolean;
  readonly error: string | null;
  readonly onChange: (value: string) => void;
}) {
  const t = useTranslations("programs.editor");
  const id = useId();
  const [editing, setEditing] = useState(false);
  const open = (editing || error !== null) && !readOnly;
  if (!open) {
    return (
      <div className="grid gap-1.5">
        <span aria-hidden="true" className="text-sm font-medium">
          {t("terms")}
        </span>
        {/* Named by its own text, so what is read is what is seen (WCAG 2.5.3). */}
        <button
          type="button"
          disabled={readOnly}
          onClick={() => {
            setEditing(true);
          }}
          className="group grid gap-2 rounded-xl border border-border bg-background p-4 text-left outline-none transition-colors enabled:hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="sr-only">{t("terms")}: </span>
          <span className="line-clamp-4 text-sm whitespace-pre-line text-muted-foreground">
            {value.trim() === "" ? t("termsEmpty") : value}
          </span>
          {readOnly ? null : (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <Pencil aria-hidden="true" className="size-3.5" />
              {t("termsEdit")}
            </span>
          )}
        </button>
      </div>
    );
  }
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("terms")}</Label>
      <Textarea
        id={id}
        value={value}
        maxLength={TERMS_MAX}
        autoFocus={editing}
        rows={6}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="text-base"
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t("termsHint")}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
