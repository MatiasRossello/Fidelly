"use client";

import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { useId, useState } from "react";

/**
 * Colour picker plus the hex value as text (keyboard and screen-reader friendly). The text
 * input is the one submitted; the picker only fills it.
 */
export function ColorField({
  name,
  label,
  defaultValue,
  onChange,
  error,
}: {
  readonly name: string;
  readonly label: string;
  readonly defaultValue: string;
  readonly onChange?: (value: string) => void;
  readonly error?: string | null;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const update = (next: string) => {
    setValue(next);
    onChange?.(next);
  };
  const valid = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-hidden="true"
          tabIndex={-1}
          value={valid ? value.toLowerCase() : "#000000"}
          onChange={(event) => {
            update(event.target.value.toUpperCase());
          }}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-input bg-surface p-1"
        />
        <Input
          id={id}
          name={name}
          value={value}
          onChange={(event) => {
            update(event.target.value.trim());
          }}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 font-mono text-base uppercase"
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
