"use client";

import { localeSchema } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { useAction } from "next-safe-action/hooks";
import { useLocale, useTranslations } from "next-intl";
import type { SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import {
  completeOnboarding,
  requestPasswordReset,
  resetPassword,
  signIn,
  signInWithGoogle,
  signUp,
  verifyMfa,
} from "@/server/actions/auth";

function useAppLocale() {
  return localeSchema.parse(useLocale());
}

function submitWith(handler: (form: FormData) => void) {
  return (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    handler(new FormData(event.currentTarget));
  };
}

export function SignUpForm() {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending, hasSucceeded } = useAction(signUp);
  const { formError, fieldError } = useActionErrors(result);

  if (hasSucceeded) {
    return (
      <div className="grid gap-2" role="status">
        <h2 className="text-xl">{t("signUp.doneTitle")}</h2>
        <p className="text-muted-foreground">{t("signUp.doneBody")}</p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({
          businessName: formValue(form, "businessName"),
          email: formValue(form, "email"),
          password: formValue(form, "password"),
          locale,
        });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="businessName"
        label={t("businessName")}
        autoComplete="organization"
        required
        maxLength={80}
        error={fieldError("businessName")}
      />
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        required
        error={fieldError("email")}
      />
      <Field
        name="password"
        type="password"
        label={t("password")}
        autoComplete="new-password"
        required
        minLength={12}
        hint={t("passwordHint")}
        error={fieldError("password")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("signUp.submit")}
      </Button>
    </form>
  );
}

export function LoginForm({ next }: { readonly next?: string }) {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending } = useAction(signIn);
  const { formError, fieldError } = useActionErrors(result);

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({
          email: formValue(form, "email"),
          password: formValue(form, "password"),
          next,
          locale,
        });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        required
        error={fieldError("email")}
      />
      <Field
        name="password"
        type="password"
        label={t("password")}
        autoComplete="current-password"
        required
        error={fieldError("password")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("login.submit")}
      </Button>
    </form>
  );
}

/**
 * Google's "G", in the colours its sign-in branding guidelines require (the only fixed colours
 * outside the brand palette). Decorative: the button says "Continue with Google".
 */
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleButton({ next }: { readonly next?: string }) {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending } = useAction(signInWithGoogle);
  const { formError } = useActionErrors(result);
  return (
    <div className="grid gap-2">
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={() => {
          execute({ locale, next });
        }}
      >
        <GoogleMark />
        {t("google")}
      </Button>
    </div>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending, hasSucceeded } = useAction(requestPasswordReset);
  const { formError, fieldError } = useActionErrors(result);

  if (hasSucceeded) {
    return (
      <div className="grid gap-2" role="status">
        <h2 className="text-xl">{t("forgot.doneTitle")}</h2>
        <p className="text-muted-foreground">{t("forgot.doneBody")}</p>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({ email: formValue(form, "email"), locale });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        required
        error={fieldError("email")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("forgot.submit")}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending } = useAction(resetPassword);
  const { formError, fieldError } = useActionErrors(result);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({ password: formValue(form, "password"), locale });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="password"
        type="password"
        label={t("newPassword")}
        autoComplete="new-password"
        required
        minLength={12}
        hint={t("passwordHint")}
        error={fieldError("password")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("reset.submit")}
      </Button>
    </form>
  );
}

export function MfaChallengeForm({ next }: { readonly next?: string }) {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending } = useAction(verifyMfa);
  const { formError, fieldError } = useActionErrors(result);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({ code: formValue(form, "code").replace(/\s/g, ""), next, locale });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="code"
        label={t("code")}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        error={fieldError("code")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("mfa.submit")}
      </Button>
    </form>
  );
}

export function OnboardingForm({ defaultName }: { readonly defaultName: string }) {
  const t = useTranslations("auth");
  const locale = useAppLocale();
  const { execute, result, isPending } = useAction(completeOnboarding);
  const { formError, fieldError } = useActionErrors(result);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={submitWith((form) => {
        execute({ businessName: formValue(form, "businessName"), locale });
      })}
    >
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="businessName"
        label={t("businessName")}
        autoComplete="organization"
        defaultValue={defaultName}
        required
        maxLength={80}
        error={fieldError("businessName")}
      />
      <Button type="submit" size="lg" disabled={isPending}>
        {t("onboarding.submit")}
      </Button>
    </form>
  );
}
