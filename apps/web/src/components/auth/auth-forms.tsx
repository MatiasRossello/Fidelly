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
