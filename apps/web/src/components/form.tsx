"use client";

import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { useTranslations } from "next-intl";
import { useId, useState, type ComponentProps, type ReactNode } from "react";

interface ActionResultLike {
  readonly serverError?: string;
  readonly validationErrors?: {
    readonly formErrors?: readonly string[];
    readonly fieldErrors?: Readonly<Partial<Record<string, readonly string[] | undefined>>>;
  };
}

/**
 * Translates a next-safe-action result into UI messages. The server sends error codes only
 * (src/server/safe-action.ts); the text lives in the message files.
 */
export function useActionErrors(result: ActionResultLike) {
  const t = useTranslations("auth.errors");
  const formError = result.serverError ? t(result.serverError) : null;
  const fieldError = (name: string) =>
    result.validationErrors?.fieldErrors?.[name]?.length ? t(`fields.${name}`) : null;
  return { formError, fieldError };
}

type FieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly error?: string | null;
};

/**
 * Labelled input with hint and error wired to aria-describedby (WCAG 2.2 AA). A password field
 * gets a "Show" toggle (aria-pressed), so the owner can check what they typed.
 */
export function Field({ label, hint, error, className, type, ...input }: FieldProps) {
  const t = useTranslations("auth");
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const password = type === "password";
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={password && revealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-11 text-base ${password ? "pr-20" : ""} ${className ?? ""}`}
          {...input}
        />
        {password ? (
          <button
            type="button"
            aria-controls={id}
            aria-pressed={revealed}
            onClick={() => {
              setRevealed((value) => !value);
            }}
            className="absolute top-1/2 right-1.5 h-8 -translate-y-1/2 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary-soft/70"
          >
            {revealed ? t("hidePassword") : t("showPassword")}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const toneClasses = {
  error:
    "rounded-xl border border-destructive/40 bg-surface px-3.5 py-2.5 text-sm font-medium text-destructive",
  success:
    "rounded-xl border border-border bg-primary-soft px-3.5 py-2.5 text-sm font-medium text-primary-soft-foreground",
  info: "rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm text-foreground",
} as const;

/** Form-level message announced by screen readers. */
export function FormMessage({
  tone,
  children,
}: {
  readonly tone: "error" | "success" | "info";
  readonly children: ReactNode;
}) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={toneClasses[tone]}>
      {children}
    </p>
  );
}

export function formValue(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
