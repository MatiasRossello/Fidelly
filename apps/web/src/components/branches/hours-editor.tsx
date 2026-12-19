"use client";

import { MAX_RANGES_PER_DAY, type TimeRange } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Switch } from "@fidelly/ui/components/switch";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import type { EditableHours } from "./branch-values";

const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DEFAULT_RANGE: TimeRange = { opens: "09:00", closes: "18:00" };

/** `<input type="time">` cannot show 24:00: midnight is entered as 00:00 when closing. */
export const toInputTime = (time: string) => (time === "24:00" ? "00:00" : time);
export const fromClosingInput = (time: string) => (time === "00:00" ? "24:00" : time);

/**
 * Opening hours per weekday: closed, or 1 to 4 ranges (split schedules). Errors come from the
 * domain schema, keyed by `hours.<day>.<range>`.
 */
export function HoursEditor({
  value,
  onChange,
  issues,
}: {
  readonly value: EditableHours;
  readonly onChange: (next: EditableHours) => void;
  readonly issues: Map<string, string>;
}) {
  const t = useTranslations("branches.hours");
  const baseId = useId();
  const locale = useLocale();
  // Spanish writes weekdays in lower case inside a sentence; English keeps the capital.
  const dayInText = (day: string) => (locale === "es" ? day.toLocaleLowerCase("es") : day);
  const firstOpen = value.findIndex((ranges) => ranges.length > 0);
  const openDays = value.filter((ranges) => ranges.length > 0).length;
  const setDay = (day: number, ranges: TimeRange[]) => {
    onChange(value.map((current, index) => (index === day ? ranges : current)));
  };

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-lg font-semibold">{t("title")}</legend>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <p className="max-w-prose text-sm text-muted-foreground">{t("hint")}</p>
        {firstOpen >= 0 && openDays > 1 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const source = value[firstOpen] ?? [];
              onChange(
                value.map((current) =>
                  current.length > 0 ? source.map((range) => ({ ...range })) : current,
                ),
              );
            }}
          >
            <Copy aria-hidden="true" />
            {t("copyFrom", { day: dayInText(t(`days.${DAY_KEYS[firstOpen] ?? "mon"}`)) })}
          </Button>
        ) : null}
      </div>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface-elevated px-3 sm:px-4">
        {DAY_KEYS.map((key, day) => {
          const ranges = value[day] ?? [];
          const open = ranges.length > 0;
          const dayIssue = [...issues.entries()].find(([path]) => path.startsWith(`hours.${day}`));
          const errorId = `${baseId}-${key}-error`;
          return (
            <li
              key={key}
              className="grid gap-2 py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-start sm:gap-4"
            >
              <div className="flex min-h-11 items-center justify-between gap-2 sm:justify-start">
                <span id={`${baseId}-${key}`} className="w-24 font-medium">
                  {t(`days.${key}`)}
                </span>
                <span className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={open}
                    aria-label={t("openOn", { day: t(`days.${key}`) })}
                    onCheckedChange={(checked) => {
                      setDay(day, checked ? [DEFAULT_RANGE] : []);
                    }}
                  />
                  <span aria-hidden="true" className="sm:sr-only">
                    {open ? t("open") : t("closed")}
                  </span>
                </span>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                {open ? null : (
                  <span className="hidden min-h-11 items-center text-sm text-muted-foreground sm:flex">
                    {t("closed")}
                  </span>
                )}
                {ranges.map((range, index) => (
                  <div
                    key={index}
                    role="group"
                    aria-label={t("rangeLabel", { day: t(`days.${key}`), number: index + 1 })}
                    className="flex items-center gap-1.5"
                  >
                    <label className="contents">
                      <span className="sr-only">{t("opens")}</span>
                      <Input
                        type="time"
                        value={range.opens}
                        aria-invalid={dayIssue ? true : undefined}
                        aria-describedby={dayIssue ? errorId : undefined}
                        onChange={(event) => {
                          const next = [...ranges];
                          next[index] = { ...range, opens: event.target.value };
                          setDay(day, next);
                        }}
                        className="h-11 w-[8.75rem] text-base"
                      />
                    </label>
                    <span aria-hidden="true" className="text-muted-foreground">
                      –
                    </span>
                    <label className="contents">
                      <span className="sr-only">{t("closes")}</span>
                      <Input
                        type="time"
                        value={toInputTime(range.closes)}
                        aria-invalid={dayIssue ? true : undefined}
                        aria-describedby={dayIssue ? errorId : undefined}
                        onChange={(event) => {
                          const next = [...ranges];
                          next[index] = { ...range, closes: fromClosingInput(event.target.value) };
                          setDay(day, next);
                        }}
                        className="h-11 w-[8.75rem] text-base"
                      />
                    </label>
                    {ranges.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11"
                        aria-label={t("removeRange", { day: t(`days.${key}`), number: index + 1 })}
                        onClick={() => {
                          setDay(
                            day,
                            ranges.filter((_, i) => i !== index),
                          );
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {open && ranges.length < MAX_RANGES_PER_DAY ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 text-primary"
                    aria-label={t("addRangeLabel", { day: t(`days.${key}`) })}
                    onClick={() => {
                      const last = ranges.at(-1);
                      const opens = last && last.closes !== "24:00" ? last.closes : "18:00";
                      setDay(day, [...ranges, { opens, closes: "24:00" }]);
                    }}
                  >
                    <Plus aria-hidden="true" />
                    {t("addRange")}
                  </Button>
                ) : null}
                {dayIssue ? (
                  <p id={errorId} className="basis-full text-sm font-medium text-destructive">
                    {dayIssue[1] === "overlapping_ranges" ? t("overlap") : t("invalidRange")}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
