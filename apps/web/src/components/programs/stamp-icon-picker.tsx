"use client";

import { stampIcons, type StampIcon as StampIconKey } from "@fidelly/domain";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { StampIcon } from "./stamp-icon";

/**
 * Every stamp icon in one row that scrolls sideways, the chosen one marked; arrows move
 * between them (a radio group). The name of each one is read out and shown on hover.
 */
export function StampIconPicker({
  value,
  onChange,
}: {
  readonly value: StampIconKey;
  readonly onChange: (icon: StampIconKey) => void;
}) {
  const t = useTranslations("programs.editor");
  const labelId = useId();
  return (
    <div className="grid min-w-0 gap-2">
      <span id={labelId} className="text-sm font-medium">
        {t("stampIcon")}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="relative -mx-1 flex snap-x gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible px-1 py-1 [scrollbar-width:thin]"
      >
        {stampIcons.map((icon) => {
          const selected = value === icon;
          return (
            <label
              key={icon}
              title={t(`icons.${icon}`)}
              className={`grid size-14 shrink-0 cursor-pointer snap-start place-items-center rounded-xl border-2 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${
                selected
                  ? "border-primary bg-primary-soft"
                  : "border-transparent bg-surface-elevated hover:bg-primary-soft/60"
              }`}
            >
              <input
                type="radio"
                name="stampIcon"
                value={icon}
                checked={selected}
                aria-label={t(`icons.${icon}`)}
                onChange={() => {
                  onChange(icon);
                }}
                className="sr-only"
              />
              <StampIcon icon={icon} className="size-9" />
            </label>
          );
        })}
      </div>
    </div>
  );
}
