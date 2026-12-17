"use client";

import { stampIcons, type StampIcon as StampIconKey } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { StampIcon } from "./stamp-icon";

/**
 * Stamp icon as a button that shows the chosen one; only when tapped does it open every icon.
 * A pointer pick closes the list; keyboard users move with the arrows and close with "Listo".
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
  const pickerId = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div className="grid gap-2">
      <span id={labelId} className="text-sm font-medium">
        {t("stampIcon")}
      </span>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={pickerId}
        aria-describedby={labelId}
        onClick={() => {
          setOpen(!open);
        }}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-background p-2 pr-4 text-left outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-fit"
      >
        <span className="flex size-12 items-center justify-center rounded-lg bg-primary-soft">
          <StampIcon icon={value} className="size-9" />
        </span>
        <span className="grid flex-1">
          <span className="font-semibold">{t(`icons.${value}`)}</span>
          <span className="text-sm text-primary">{t("changeIcon")}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? (
        <div id={pickerId} className="grid gap-3 rounded-xl border border-border bg-background p-3">
          <div
            role="radiogroup"
            aria-labelledby={labelId}
            className="grid grid-cols-4 gap-2 sm:grid-cols-5"
          >
            {stampIcons.map((icon) => {
              const selected = value === icon;
              return (
                <label
                  key={icon}
                  className={`grid cursor-pointer justify-items-center gap-1 rounded-xl border p-2 text-center transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${selected ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-transparent hover:bg-primary-soft/60"}`}
                >
                  <input
                    type="radio"
                    name="stampIcon"
                    value={icon}
                    checked={selected}
                    onChange={() => {
                      onChange(icon);
                    }}
                    onClick={(event) => {
                      // detail is 0 when the arrows or space chose it: keep the list open.
                      if (event.detail > 0) close();
                    }}
                    className="sr-only"
                  />
                  <StampIcon icon={icon} className="size-9" />
                  <span className="text-xs leading-tight">{t(`icons.${icon}`)}</span>
                </label>
              );
            })}
          </div>
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={close}>
            {t("iconsDone")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
