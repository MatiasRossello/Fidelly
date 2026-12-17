"use client";

import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { useTranslations } from "next-intl";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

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

const SUCCESS_VISIBLE_MS = 6000;

/** Scrolls without animation when the visitor asked for reduced motion (CLAUDE.md §7). */
function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * Form-level message announced by screen readers, made to be noticed (CLAUDE.md §7):
 * - success floats at the bottom of the screen for a few seconds, wherever the form was saved;
 * - an error is a strong banner that scrolls into view and takes the focus;
 * - info stays a quiet inline note.
 */
export function FormMessage({
  tone,
  children,
}: {
  readonly tone: "error" | "success" | "info" | "warning";
  readonly children: ReactNode;
}) {
  const t = useTranslations("common");
  const errorRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (tone === "success") {
      const timer = window.setTimeout(() => {
        setVisible(false);
      }, SUCCESS_VISIBLE_MS);
      return () => {
        window.clearTimeout(timer);
      };
    }
    if (tone === "error" && errorRef.current) {
      errorRef.current.scrollIntoView({ block: "center", behavior: scrollBehavior() });
      errorRef.current.focus({ preventScroll: true });
    }
    return undefined;
  }, [tone]);

  // Info and warning stand out from the cards they sit on: their own background, border and icon.
  if (tone === "info" || tone === "warning") {
    const Icon = tone === "info" ? Info : TriangleAlert;
    return (
      <div
        role="status"
        className={
          tone === "info"
            ? "flex items-start gap-2.5 rounded-lg border border-primary/40 bg-primary-soft px-3 py-2 text-sm font-medium text-primary-soft-foreground"
            : "flex items-start gap-2.5 rounded-lg border-2 border-accent bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-soft-foreground"
        }
      >
        <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p>{children}</p>
      </div>
    );
  }

  if (tone === "error") {
    return (
      <div
        ref={errorRef}
        role="alert"
        tabIndex={-1}
        className="flex items-start gap-3 rounded-xl border-2 border-destructive bg-destructive/10 px-4 py-3 text-base font-semibold text-destructive outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
        <p>{children}</p>
      </div>
    );
  }

  return (
    <div
      role="status"
      className={
        visible
          ? "fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-md"
          : "sr-only"
      }
    >
      <CircleCheck aria-hidden className="size-5 shrink-0" />
      <p className="grow">{children}</p>
      {visible ? (
        <button
          type="button"
          onClick={() => {
            setVisible(false);
          }}
          className="rounded-md p-1 hover:bg-primary-foreground/15 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <X aria-hidden className="size-4" />
          <span className="sr-only">{t("close")}</span>
        </button>
      ) : null}
    </div>
  );
}

/**
 * After a failed submit, takes the owner to the first field with a problem: scrolls it to the
 * middle of the screen and focuses it. Call it with the form after the issues are rendered.
 */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
  if (!field) return;
  field.scrollIntoView({ block: "center", behavior: scrollBehavior() });
  field.focus({ preventScroll: true });
}

/** Runs focusFirstInvalid once the issues of a submit are on screen. */
export function useFocusFirstInvalid(issues: ReadonlyMap<string, string>) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (issues.size > 0) focusFirstInvalid(formRef.current);
  }, [issues]);
  return formRef;
}

export function formValue(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
