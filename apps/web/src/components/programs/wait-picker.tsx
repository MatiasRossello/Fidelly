"use client";

import { cn } from "@fidelly/ui/lib/utils";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

const PRESETS = [0, 5, 10, 30, 60, 1440] as const;
const MAX_MINUTES = 1440;
const CUSTOM_STEP = 5;

const stepClass =
  "grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground outline-none transition-colors enabled:hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40";

/**
 * The minimum wait between two stamps of one card: the usual values as tiles to tap, and
 * "Other" with − and + (or typing) for any value from 0 to 1440 minutes.
 */
export function WaitPicker({
  value,
  error,
  onChange,
}: {
  readonly value: string;
  readonly error: string | null;
  readonly onChange: (value: string) => void;
}) {
  const t = useTranslations("programs.editor.wait");
  const id = useId();
  const minutes = Number(value);
  const isPreset = value.trim() !== "" && PRESETS.some((preset) => preset === minutes);
  const [custom, setCustom] = useState(!isPreset);
  const showCustom = custom || !isPreset;

  const label = (preset: number) => {
    if (preset === 0) return t("none");
    if (preset === 1440) return t("day");
    if (preset === 60) return t("hour");
    return t("minutes", { count: preset });
  };
  const step = (delta: number) => {
    const base = Number.isFinite(minutes) ? minutes : 0;
    onChange(String(Math.min(Math.max(base + delta, 0), MAX_MINUTES)));
  };

  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label={t("label")} className="grid grid-cols-3 gap-2">
        {PRESETS.map((preset) => {
          const selected = !showCustom && minutes === preset;
          return (
            <button
              key={preset}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setCustom(false);
                onChange(String(preset));
              }}
              className={cn(
                "min-h-12 rounded-2xl border px-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface hover:bg-primary-soft/60",
              )}
            >
              {label(preset)}
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={showCustom}
          onClick={() => {
            setCustom(true);
          }}
          className={cn(
            "col-span-3 min-h-12 rounded-2xl border px-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
            showCustom
              ? "border-primary bg-primary-soft text-primary-soft-foreground"
              : "border-dashed border-border bg-surface hover:bg-primary-soft/60",
          )}
        >
          {t("other")}
        </button>
      </div>

      {showCustom ? (
        <div className="grid gap-1.5 rounded-2xl bg-primary-soft/40 p-3">
          <label htmlFor={id} className="text-sm font-medium">
            {t("customLabel")}
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={stepClass}
              aria-label={t("less")}
              disabled={minutes <= 0}
              onClick={() => {
                step(-CUSTOM_STEP);
              }}
            >
              <Minus aria-hidden="true" className="size-4" />
            </button>
            <div className="flex h-11 min-w-0 grow items-center justify-center gap-1.5 rounded-full border border-input bg-surface px-4 focus-within:ring-3 focus-within:ring-ring/50">
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_MINUTES}
                value={value}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  onChange(event.target.value);
                }}
                className="w-16 [appearance:textfield] bg-transparent text-center text-lg font-bold tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-sm text-muted-foreground">{t("unit")}</span>
            </div>
            <button
              type="button"
              className={stepClass}
              aria-label={t("more")}
              disabled={minutes >= MAX_MINUTES}
              onClick={() => {
                step(CUSTOM_STEP);
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <p className="text-sm text-pretty text-muted-foreground">{t("hint")}</p>
    </div>
  );
}
