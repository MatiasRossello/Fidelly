"use client";

import { localeSchema } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { useAction } from "next-safe-action/hooks";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import {
  changePassword,
  confirmMfaEnrollment,
  disableMfa,
  signOut,
  startMfaEnrollment,
} from "@/server/actions/auth";

function onSubmit(handler: (form: FormData) => void) {
  return (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    handler(new FormData(event.currentTarget));
  };
}

interface MfaSettingsProps {
  /** Verified TOTP factor, if 2FA is on. */
  readonly factorId: string | null;
  /** Whether this session passed 2FA (required to turn it off). */
  readonly sessionIsAal2: boolean;
}

export function MfaSettings({ factorId, sessionIsAal2 }: MfaSettingsProps) {
  const t = useTranslations("account.mfa");
  const auth = useTranslations("auth");
  const router = useRouter();
  const start = useAction(startMfaEnrollment);
  const confirm = useAction(confirmMfaEnrollment, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const disable = useAction(disableMfa, {
    onSuccess: () => {
      router.refresh();
    },
  });
  const startErrors = useActionErrors(start.result);
  const confirmErrors = useActionErrors(confirm.result);
  const disableErrors = useActionErrors(disable.result);
  const enrollment = start.result.data;

  if (factorId) {
    return (
      <div className="grid gap-3">
        <p>
          <span className="font-medium">{t("title")}:</span> {t("enabled")}
        </p>
        {confirm.hasSucceeded ? (
          <FormMessage tone="success">{t("enabledNotice")}</FormMessage>
        ) : null}
        {disableErrors.formError ? (
          <FormMessage tone="error">{disableErrors.formError}</FormMessage>
        ) : null}
        {sessionIsAal2 ? (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={disable.isPending}
            onClick={() => {
              disable.execute({ factorId });
            }}
          >
            {t("disable")}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t("needsAal2")}</p>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <p>
        <span className="font-medium">{t("title")}:</span> {t("disabled")}
      </p>
      <p className="text-sm text-muted-foreground">{t("description")}</p>
      {disable.hasSucceeded ? (
        <FormMessage tone="success">{t("disabledNotice")}</FormMessage>
      ) : null}
      {startErrors.formError ? (
        <FormMessage tone="error">{startErrors.formError}</FormMessage>
      ) : null}
      {enrollment ? (
        <form
          noValidate
          className="grid gap-4"
          onSubmit={onSubmit((form) => {
            confirm.execute({
              factorId: enrollment.factorId,
              code: formValue(form, "code").replace(/\s/g, ""),
            });
          })}
        >
          <p className="text-sm">{t("scan")}</p>
          {/* Supabase returns the QR as an SVG data URI; img-src allows data: (CSP). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrollment.qrCode}
            alt={t("qrAlt")}
            width={192}
            height={192}
            className="rounded-lg bg-white p-2"
          />
          <code
            className="w-fit rounded bg-muted px-2 py-1 text-sm break-all"
            data-testid="totp-secret"
          >
            {enrollment.secret}
          </code>
          {confirmErrors.formError ? (
            <FormMessage tone="error">{confirmErrors.formError}</FormMessage>
          ) : null}
          <Field
            name="code"
            label={auth("code")}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            error={confirmErrors.fieldError("code")}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={confirm.isPending}>
              {t("confirm")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                start.reset();
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          className="w-fit"
          disabled={start.isPending}
          onClick={() => {
            start.execute();
          }}
        >
          {t("enable")}
        </Button>
      )}
    </div>
  );
}

export function ChangePasswordForm() {
  const t = useTranslations("account.password");
  const auth = useTranslations("auth");
  const { execute, result, isPending, hasSucceeded } = useAction(changePassword);
  const { formError, fieldError } = useActionErrors(result);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={onSubmit((form) => {
        execute({
          currentPassword: formValue(form, "currentPassword"),
          password: formValue(form, "password"),
        });
      })}
    >
      {hasSucceeded ? <FormMessage tone="success">{t("changed")}</FormMessage> : null}
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <Field
        name="currentPassword"
        type="password"
        label={auth("currentPassword")}
        autoComplete="current-password"
        required
        error={fieldError("currentPassword")}
      />
      <Field
        name="password"
        type="password"
        label={auth("newPassword")}
        autoComplete="new-password"
        required
        minLength={12}
        hint={auth("passwordHint")}
        error={fieldError("password")}
      />
      <Button type="submit" className="w-fit" disabled={isPending}>
        {t("submit")}
      </Button>
    </form>
  );
}

export function SignOutButton() {
  const t = useTranslations("auth");
  const locale = localeSchema.parse(useLocale());
  const { execute, isPending } = useAction(signOut);
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={isPending}
      onClick={() => {
        execute({ locale });
      }}
    >
      {t("signOut")}
    </Button>
  );
}
