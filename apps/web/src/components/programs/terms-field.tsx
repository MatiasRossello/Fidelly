"use client";

import { Label } from "@fidelly/ui/components/label";
import { Textarea } from "@fidelly/ui/components/textarea";
import { useTranslations } from "next-intl";
import { useId } from "react";

const TERMS_MAX = 2000;

/** Terms and conditions (new programs start from a generic one), in the "Opciones" sheet. */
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
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("terms")}</Label>
      <Textarea
        id={id}
        value={value}
        maxLength={TERMS_MAX}
        readOnly={readOnly}
        rows={10}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="text-base"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
