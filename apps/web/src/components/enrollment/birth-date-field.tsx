"use client";

import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

/** How far back the year list goes (the domain accepts up to 120 years; nobody scrolls that far). */
const YEARS_BACK = 100;

function daysIn(month: number, year: number | null): number {
  // Without a year yet, February keeps the 29th: a leap-year birthday must stay choosable.
  return new Date(Date.UTC(year ?? 2000, month, 0)).getUTCDate();
}

/**
 * Birth date as day, month and year lists: on a phone each opens the native wheel, which is
 * much quicker for a date decades ago than a calendar that starts on today. The value travels
 * in a hidden "birthDate" input as YYYY-MM-DD (empty until the three are chosen).
 */
export function BirthDateField({ error }: { readonly error?: string | null }) {
  const t = useTranslations("join");
  const locale = useLocale();
  const id = useId();
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const thisYear = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2000, index, 1)),
    ),
  );
  const maxDay = month === "" ? 31 : daysIn(Number(month), year === "" ? null : Number(year));
  const value =
    day !== "" && month !== "" && year !== "" && Number(day) <= maxDay
      ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      : "";
  const errorId = error ? `${id}-error` : undefined;
  const select = (label: string, part: string) => ({
    id: `${id}-${part}`,
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": errorId,
    className:
      "w-full [&>select]:h-12 [&>select]:pr-8 [&>select]:pl-3 [&>select]:text-base [&>svg]:right-2.5",
  });

  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{t("birthDate")}</legend>
      <div className="grid grid-cols-[1fr_1.5fr_1.2fr] gap-2">
        <NativeSelect
          {...select(t("day"), "day")}
          value={day}
          onChange={(event) => {
            setDay(event.target.value);
          }}
        >
          <NativeSelectOption value="">{t("day")}</NativeSelectOption>
          {Array.from({ length: maxDay }, (_, index) => (
            <NativeSelectOption key={index + 1} value={String(index + 1)}>
              {index + 1}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          {...select(t("month"), "month")}
          value={month}
          onChange={(event) => {
            const next = event.target.value;
            setMonth(next);
            if (
              next !== "" &&
              Number(day) > daysIn(Number(next), year === "" ? null : Number(year))
            )
              setDay("");
          }}
        >
          <NativeSelectOption value="">{t("month")}</NativeSelectOption>
          {months.map((name, index) => (
            <NativeSelectOption key={name} value={String(index + 1)}>
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          {...select(t("year"), "year")}
          value={year}
          onChange={(event) => {
            const next = event.target.value;
            setYear(next);
            if (
              month !== "" &&
              Number(day) > daysIn(Number(month), next === "" ? null : Number(next))
            )
              setDay("");
          }}
        >
          <NativeSelectOption value="">{t("year")}</NativeSelectOption>
          {Array.from({ length: YEARS_BACK + 1 }, (_, index) => thisYear - index).map((option) => (
            <NativeSelectOption key={option} value={String(option)}>
              {option}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <input type="hidden" name="birthDate" value={value} />
      <p className="text-sm text-muted-foreground">{t("birthDateHint")}</p>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
