"use client";

import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { passwordRules } from "@/lib/auth-schemas";

/**
 * New-password input with the password policy as a live checklist: each rule shows a tick or a
 * cross while the owner types (CLAUDE.md §6.3). The list is linked to the input with
 * aria-describedby, so screen readers read it on focus instead of on every key.
 */
export function PasswordField({
  name = "password",
  label,
  error,
}: {
  readonly name?: string;
  readonly label: string;
  readonly error?: string | null;
}) {
  const t = useTranslations("auth.passwordRules");
  const id = useId();
  const [value, setValue] = useState("");
  const rulesId = `${id}-rules`;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        type="password"
        autoComplete="new-password"
        required
        minLength={12}
        maxLength={72}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={[rulesId, errorId].filter(Boolean).join(" ")}
        className="h-11 text-base"
      />
      <div id={rulesId} className="grid gap-1 text-sm">
        <p className="text-muted-foreground">{t("title")}</p>
        <ul className="grid gap-1">
          {passwordRules.map((rule) => {
            const met = rule.test(value);
            const Icon = met ? Check : X;
            return (
              <li
                key={rule.key}
                className={`flex items-center gap-2 ${met ? "font-medium text-primary" : "text-muted-foreground"}`}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span>{t(rule.key)}</span>
                <span className="sr-only">({met ? t("met") : t("unmet")})</span>
              </li>
            );
          })}
        </ul>
      </div>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
