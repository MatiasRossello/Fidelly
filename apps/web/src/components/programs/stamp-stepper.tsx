"use client";

import { STAMPS_MAX, STAMPS_MIN } from "@fidelly/domain";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

const stepClass =
  "grid size-12 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground outline-none transition-colors enabled:hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40";

/** Stamps for the reward: big − and + buttons around the number, which can also be typed. */
export function StampStepper({
  value,
  error,
  disabled,
  onChange,
}: {
  readonly value: string;
  readonly error: string | null;
  readonly disabled: boolean;
  readonly onChange: (value: string) => void;
}) {
  const t = useTranslations("programs.editor");
  const id = useId();
  const number = Number(value);
  const valid = Number.isInteger(number) && value.trim() !== "";
  const step = (delta: number) => {
    const base = valid ? number : STAMPS_MIN;
    onChange(String(Math.min(Math.max(base + delta, STAMPS_MIN), STAMPS_MAX)));
  };
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{t("stampsRequired")}</Label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={stepClass}
          aria-label={t("stampsLess")}
          disabled={disabled || (valid && number <= STAMPS_MIN)}
          onClick={() => {
            step(-1);
          }}
        >
          <Minus aria-hidden="true" className="size-5" />
        </button>
        <Input
          id={id}
          name="stampsRequired"
          type="number"
          inputMode="numeric"
          min={STAMPS_MIN}
          max={STAMPS_MAX}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            onChange(event.target.value);
          }}
          className="h-12 w-20 [appearance:textfield] text-center text-xl font-extrabold [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          className={stepClass}
          aria-label={t("stampsMore")}
          disabled={disabled || (valid && number >= STAMPS_MAX)}
          onClick={() => {
            step(1);
          }}
        >
          <Plus aria-hidden="true" className="size-5" />
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
