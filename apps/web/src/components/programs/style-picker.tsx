"use client";

import type { LogoStyle } from "@fidelly/domain";
import { Label } from "@fidelly/ui/components/label";
import { Switch } from "@fidelly/ui/components/switch";
import { Paintbrush, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ColorField } from "@/components/settings/color-field";
import { cardStyleOf, cardStyles } from "@/lib/card-styles";
import type { EditorValues } from "./editor-values";

type Design = EditorValues["design"];
type Colors = Omit<Design, "stampIcon">;

const sameHex = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

function sameColors(design: Colors, style: Colors) {
  return (
    sameHex(design.backgroundColor, style.backgroundColor) &&
    sameHex(design.foregroundColor, style.foregroundColor) &&
    sameHex(design.labelColor, style.labelColor) &&
    (design.gradient === null
      ? style.gradient === null
      : style.gradient !== null &&
        sameHex(design.gradient.from, style.gradient.from) &&
        sameHex(design.gradient.to, style.gradient.to))
  );
}

/**
 * A tiny card in the set's colours, with its gradient strip when it has one. SVG fills and
 * gradients are attributes, so the strict CSP allows them.
 */
function Swatch({ colors }: { readonly colors: Colors }) {
  // useId may include characters that url(#…) does not accept.
  const id = `swatch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const strip = colors.gradient ? `url(#${id})` : colors.backgroundColor;
  return (
    <svg
      viewBox="0 0 48 30"
      aria-hidden="true"
      className="h-11 w-full rounded-lg ring-1 ring-border"
    >
      {colors.gradient ? (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors.gradient.from} />
            <stop offset="1" stopColor={colors.gradient.to} />
          </linearGradient>
        </defs>
      ) : null}
      <rect width="48" height="30" rx="6" fill={colors.backgroundColor} />
      <rect x="6" y="5" width="14" height="3" rx="1.5" fill={colors.labelColor} />
      <rect x="3" y="12" width="42" height="14" rx="3" fill={strip} />
      <circle cx="11" cy="19" r="3" fill={colors.labelColor} />
      <circle cx="19" cy="19" r="3" fill="none" stroke={colors.foregroundColor} strokeWidth="1" />
      <circle cx="27" cy="19" r="3" fill="none" stroke={colors.foregroundColor} strokeWidth="1" />
    </svg>
  );
}

function Option({
  name,
  label,
  checked,
  colors,
  onSelect,
}: {
  readonly name: string;
  readonly label: string;
  readonly checked: boolean;
  readonly colors: Colors;
  readonly onSelect: () => void;
}) {
  return (
    <label
      className={`grid w-[4.5rem] shrink-0 snap-start cursor-pointer gap-1.5 rounded-xl border-2 p-1.5 text-center text-xs font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
        checked ? "border-primary bg-primary-soft" : "border-transparent hover:bg-primary-soft/60"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      <Swatch colors={colors} />
      {label}
    </label>
  );
}

/**
 * Card colours: "Del logo" first when the business has a logo (ADR 0014), then ready-made sets
 * to tap, and "Personalizado" for each colour and the stamp strip gradient. `version` changes
 * when the colours change from outside (a set, discarding), so the colour fields start again.
 */
export function StylePicker({
  design,
  logoStyle,
  version,
  errors,
  onChange,
}: {
  readonly design: Design;
  readonly logoStyle: LogoStyle | null;
  readonly version: number;
  readonly errors: {
    readonly backgroundColor: string | null;
    readonly foregroundColor: string | null;
    readonly labelColor: string | null;
    readonly gradient: string | null;
  };
  readonly onChange: (patch: Partial<Design>, fromSet: boolean) => void;
}) {
  const t = useTranslations("programs.editor");
  const labelId = useId();
  const customId = useId();
  const gradientId = useId();
  const fromLogo = logoStyle !== null && sameColors(design, logoStyle);
  const preset = design.gradient === null ? cardStyleOf(design) : undefined;
  const custom = !fromLogo && preset === undefined;
  const hasError = Object.values(errors).some((error) => error !== null);
  const [openCustom, setOpenCustom] = useState(custom);
  const open = openCustom || hasError;
  return (
    <div className="grid min-w-0 gap-2">
      <span id={labelId} className="text-sm font-medium">
        {t("colors")}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="relative -mx-1 flex snap-x gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible px-1 pt-2 pb-1 [scrollbar-width:thin]"
      >
        {logoStyle ? (
          <div className="relative grid shrink-0">
            <Option
              name="cardStyle"
              label={t("styles.logo")}
              checked={fromLogo}
              colors={logoStyle}
              onSelect={() => {
                onChange({ ...logoStyle, gradient: { ...logoStyle.gradient } }, true);
              }}
            />
            <Sparkles
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 -right-1 size-4 rounded-full bg-accent p-0.5 text-accent-foreground"
            />
          </div>
        ) : null}
        {cardStyles.map((style) => (
          <Option
            key={style.id}
            name="cardStyle"
            label={t(`styles.${style.id}`)}
            checked={preset?.id === style.id}
            colors={{
              backgroundColor: style.background,
              foregroundColor: style.foreground,
              labelColor: style.label,
              gradient: null,
            }}
            onSelect={() => {
              onChange(
                {
                  backgroundColor: style.background,
                  foregroundColor: style.foreground,
                  labelColor: style.label,
                  gradient: null,
                },
                true,
              );
            }}
          />
        ))}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={customId}
          onClick={() => {
            setOpenCustom(!openCustom);
          }}
          className={`grid w-[5.5rem] shrink-0 snap-start cursor-pointer justify-items-center gap-1.5 rounded-xl border-2 p-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${
            custom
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
        <div id={customId} key={version} className="grid gap-4 rounded-2xl bg-surface-elevated p-4">
          <div className="grid gap-4 sm:grid-cols-3">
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
          <div className="flex items-center gap-3">
            <Switch
              id={gradientId}
              checked={design.gradient !== null}
              onCheckedChange={(on) => {
                onChange(
                  {
                    gradient: on
                      ? {
                          from: design.backgroundColor,
                          to: logoStyle?.gradient.to ?? design.labelColor,
                        }
                      : null,
                  },
                  true,
                );
              }}
            />
            <Label htmlFor={gradientId}>{t("gradient")}</Label>
          </div>
          {design.gradient ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <ColorField
                name="gradientFrom"
                label={t("gradientFrom")}
                defaultValue={design.gradient.from}
                onChange={(color) => {
                  if (design.gradient)
                    onChange({ gradient: { ...design.gradient, from: color } }, false);
                }}
                error={errors.gradient}
              />
              <ColorField
                name="gradientTo"
                label={t("gradientTo")}
                defaultValue={design.gradient.to}
                onChange={(color) => {
                  if (design.gradient)
                    onChange({ gradient: { ...design.gradient, to: color } }, false);
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
