"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectTriggerClassName,
} from "@fidelly/ui/components/select";
import { ChevronDownIcon } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

export interface ChoiceOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

interface ChoiceProps {
  /** The trigger's id, for the field's <Label htmlFor>. */
  readonly id: string;
  readonly options: readonly ChoiceOption[];
  /** Sent with the form in a hidden input ("" when the empty option is chosen). */
  readonly name?: string;
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onValueChange?: (value: string) => void;
  /** Sends the surrounding GET form as soon as an option is chosen (filters that apply alone). */
  readonly submitOnChange?: boolean;
  readonly placeholder?: string;
  readonly className?: string;
  readonly "aria-invalid"?: boolean;
  readonly "aria-describedby"?: string;
}

// Radix keeps "" for "nothing chosen": an option meaning "all" travels under this stand-in.
const EMPTY = "__empty__";
const toRadix = (value: string) => (value === "" ? EMPTY : value);
const fromRadix = (value: string) => (value === EMPTY ? "" : value);
const noSubscription = () => () => undefined;

/**
 * The panel's drop-down list: a rounded list in the brand's colors instead of the browser's
 * square one, with the keyboard and screen reader support of Radix Select. Works inside plain
 * GET/POST forms through a hidden input, controlled or not.
 */
export function Choice({
  id,
  options,
  name,
  value,
  defaultValue = "",
  onValueChange,
  submitOnChange = false,
  placeholder,
  className,
  ...aria
}: ChoiceProps) {
  const hiddenRef = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const current = value ?? own;
  const selected = options.find((option) => option.value === current);
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const shown = (
    <span className={selected ? "truncate" : "truncate text-muted-foreground"}>
      {selected ? selected.label : placeholder}
    </span>
  );
  const hidden = name ? <input ref={hiddenRef} type="hidden" name={name} value={current} /> : null;
  // Inside a form Radix renders a hidden <select> with an inline style, which the strict CSP
  // refuses in server HTML (CLAUDE.md §6.6). The server sends a look-alike button instead; the
  // real list takes its place once the page is hydrated (styles set from script are allowed).
  if (!hydrated) {
    return (
      <>
        <button
          type="button"
          id={id}
          aria-haspopup="listbox"
          aria-expanded={false}
          className={`${selectTriggerClassName} ${className ?? ""}`}
          {...aria}
        >
          {shown}
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        </button>
        {hidden}
      </>
    );
  }
  return (
    <>
      <Select
        value={selected ? toRadix(selected.value) : ""}
        onValueChange={(next) => {
          const chosen = fromRadix(next);
          setOwn(chosen);
          onValueChange?.(chosen);
          if (submitOnChange) {
            // After React has written the new value into the hidden input.
            setTimeout(() => hiddenRef.current?.form?.requestSubmit(), 0);
          }
        }}
      >
        <SelectTrigger id={id} className={className} {...aria}>
          {shown}
        </SelectTrigger>
        <SelectContent nonce={typeof window === "undefined" ? undefined : window.__webpack_nonce__}>
          {options.map((option) => (
            <SelectItem key={option.value} value={toRadix(option.value)} disabled={option.disabled}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hidden}
    </>
  );
}
