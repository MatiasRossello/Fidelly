"use client";

import { Paintbrush } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ColorField } from "@/components/settings/color-field";
import { cardStyleOf, cardStyles } from "@/lib/card-styles";
import type { EditorValues } from "./editor-values";

type Design = EditorValues["design"];

/** A tiny card in the set's colours. SVG fills are attributes, so the strict CSP allows them. */
function Swatch({
  background,
  foreground,
  label,
}: {
  readonly background: string;
  readonly foreground: string;
  readonly label: string;
}) {
  return (
    <svg
      viewBox="0 0 48 30"
      aria-hidden="true"
      className="h-11 w-full rounded-lg ring-1 ring-border"
    >
      <rect width="48" height="30" rx="6" fill={background} />
      <rect x="6" y="6" width="14" height="3" rx="1.5" fill={label} />
      <rect x="6" y="12" width="24" height="3" rx="1.5" fill={foreground} />
      <circle cx="9" cy="22" r="3" fill={label} />
      <circle cx="17" cy="22" r="3" fill="none" stroke={foreground} strokeWidth="1" />
      <circle cx="25" cy="22" r="3" fill="none" stroke={foreground} strokeWidth="1" />
    </svg>
  );
}

/**
 * Card colours: ready-made sets to tap, and "Personalizado" for the three colours one by one.
 * `version` changes when the colours change from outside (a set, discarding), so the colour
 * fields start again from the new values.
 */
export function StylePicker({
  design,
  version,
  errors,
  onChange,
}: {
  readonly design: Design;
  readonly version: number;
  readonly errors: {
    readonly backgroundColor: string | null;
    readonly foregroundColor: string | null;
    readonly labelColor: string | null;
  };
  readonly onChange: (patch: Partial<Design>, fromSet: boolean) => void;
}) {
  const t = useTranslations("programs.editor");
  const labelId = useId();
  const customId = useId();
  const current = cardStyleOf(design);
  const hasError = Object.values(errors).some((error) => error !== null);
  const [custom, setCustom] = useState(current === undefined);
  const open = custom || hasError;
  return (
    <div className="grid gap-3">
      <span id={labelId} className="text-sm font-medium">
        {t("colors")}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid grid-cols-4 gap-2 sm:grid-cols-7"
      >
        {cardStyles.map((style) => {
          const selected = current?.id === style.id;
          return (
            <label
              key={style.id}
              className={`grid cursor-pointer gap-1.5 rounded-xl border-2 p-1.5 text-center text-xs font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                selected
                  ? "border-primary bg-primary-soft"
                  : "border-transparent hover:bg-primary-soft/60"
              }`}
            >
              <input
                type="radio"
                name="cardStyle"
                value={style.id}
                checked={selected}
                onChange={() => {
                  onChange(
                    {
                      backgroundColor: style.background,
                      foregroundColor: style.foreground,
                      labelColor: style.label,
                    },
                    true,
                  );
                }}
                className="sr-only"
              />
              <Swatch
                background={style.background}
                foreground={style.foreground}
                label={style.label}
              />
              {t(`styles.${style.id}`)}
            </label>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={customId}
          onClick={() => {
            setCustom(!custom);
          }}
          className={`grid cursor-pointer justify-items-center gap-1.5 rounded-xl border-2 p-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${
            current === undefined
              ? "border-primary bg-primary-soft"
              : "border-transparent hover:bg-primary-soft/60"
          }`}
        >
          <span className="grid h-11 w-full place-items-center rounded-lg border border-dashed border-border bg-surface">
            <Paintbrush aria-hidden="true" className="size-5 text-primary" />
          </span>
          {t("styles.custom")}
        </button>
      </div>
      {open ? (
        <div
          id={customId}
          key={version}
          className="grid gap-4 rounded-2xl bg-surface-elevated p-4 sm:grid-cols-3"
        >
          <ColorField
            name="backgroundColor"
            label={t("backgroundColor")}
            defaultValue={design.backgroundColor}
            onChange={(color) => {
              onChange({ backgroundColor: color }, false);
            }}
            error={errors.backgroundColor}
          />
          <ColorField
            name="foregroundColor"
            label={t("foregroundColor")}
            defaultValue={design.foregroundColor}
            onChange={(color) => {
              onChange({ foregroundColor: color }, false);
            }}
            error={errors.foregroundColor}
          />
          <ColorField
            name="labelColor"
            label={t("labelColor")}
            defaultValue={design.labelColor}
            onChange={(color) => {
              onChange({ labelColor: color }, false);
            }}
            error={errors.labelColor}
          />
        </div>
      ) : null}
    </div>
  );
}
