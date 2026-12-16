"use client";

import type { WalletPlatform } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { useAction } from "next-safe-action/hooks";
import { useTranslations } from "next-intl";
import { useEffect, useId, type SubmitEvent } from "react";
import { Field, FormMessage, formValue, useActionErrors } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { joinBranch } from "@/server/actions/enrollment";
import { resetTurnstile, TurnstileWidget } from "./turnstile";

interface JoinFormProps {
  readonly joinCode: string;
  readonly platform: WalletPlatform;
  readonly turnstileSiteKey: string;
  /** false while the Apple certificate is missing: "Apple Wallet disponible pronto". */
  readonly appleAvailable: boolean;
}

function Checkbox({
  name,
  required,
  children,
  error,
}: {
  readonly name: string;
  readonly required?: boolean;
  readonly children: React.ReactNode;
  readonly error?: string | null;
}) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-1">
      <div className="flex items-start gap-3">
        <input
          id={id}
          name={name}
          type="checkbox"
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <Label htmlFor={id} className="leading-snug font-normal">
          {children}
        </Label>
      </div>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function WalletButton({
  platform,
  link,
  appleAvailable,
}: {
  readonly platform: WalletPlatform;
  readonly link: string | null;
  readonly appleAvailable: boolean;
}) {
  const t = useTranslations("join");
  if (link === null) {
    return platform === "apple" && !appleAvailable ? (
      <p className="text-muted-foreground">{t("appleSoon")}</p>
    ) : null;
  }
  return (
    <Button asChild size="lg" className="w-full">
      <a href={link}>{platform === "apple" ? t("addToApple") : t("addToGoogle")}</a>
    </Button>
  );
}

/** Sign-up form of the public page (CLAUDE.md §2.7). */
export function JoinForm({ joinCode, platform, turnstileSiteKey, appleAvailable }: JoinFormProps) {
  const t = useTranslations("join");
  const { execute, result, isPending } = useAction(joinBranch);
  const { formError, fieldError } = useActionErrors(result);
  const failed = Boolean(result.serverError ?? result.validationErrors);

  useEffect(() => {
    if (failed) resetTurnstile();
  }, [failed, result]);

  if (result.data) {
    return (
      <div className="grid gap-4" role="status" aria-live="polite">
        <h2 className="text-xl">{t("doneTitle")}</h2>
        <p className="text-muted-foreground">{t("doneBody")}</p>
        <WalletButton
          platform={platform}
          link={result.data.walletLink}
          appleAvailable={appleAvailable}
        />
      </div>
    );
  }

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    execute({
      joinCode,
      firstName: formValue(form, "firstName"),
      lastName: formValue(form, "lastName"),
      email: formValue(form, "email"),
      birthDate: formValue(form, "birthDate"),
      privacyAccepted: form.get("privacyAccepted") === "on",
      marketingConsent: form.get("marketingConsent") === "on",
      turnstileToken: formValue(form, "cf-turnstile-response"),
      website: formValue(form, "website"),
    });
  };

  return (
    <form noValidate className="grid gap-4" onSubmit={onSubmit}>
      {formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="firstName"
          label={t("firstName")}
          autoComplete="given-name"
          required
          maxLength={60}
          error={fieldError("firstName")}
        />
        <Field
          name="lastName"
          label={t("lastName")}
          autoComplete="family-name"
          required
          maxLength={60}
          error={fieldError("lastName")}
        />
      </div>
      <Field
        name="email"
        type="email"
        label={t("email")}
        autoComplete="email"
        required
        error={fieldError("email")}
      />
      <Field
        name="birthDate"
        type="date"
        label={t("birthDate")}
        autoComplete="bday"
        required
        error={fieldError("birthDate")}
      />
      {/* Honeypot: off screen and out of the tab order; people never fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          {t("honeypot")}
          <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <Checkbox name="privacyAccepted" required error={fieldError("privacyAccepted")}>
        {t.rich("privacy", {
          privacy: (chunks) => (
            <Link href={paths.privacy} className="text-primary underline underline-offset-4">
              {chunks}
            </Link>
          ),
          terms: (chunks) => (
            <Link href={paths.terms} className="text-primary underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </Checkbox>
      <Checkbox name="marketingConsent">{t("marketing")}</Checkbox>
      <TurnstileWidget siteKey={turnstileSiteKey} />
      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
