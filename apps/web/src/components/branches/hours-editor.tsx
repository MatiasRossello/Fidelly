"use client";

import { MAX_RANGES_PER_DAY, type TimeRange } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Switch } from "@fidelly/ui/components/switch";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const setDay = (day: number, ranges: TimeRange[]) => {
    onChange(value.map((current, index) => (index === day ? ranges : current)));
  };

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-lg font-semibold">{t("title")}</legend>
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
      <ul className="grid gap-3">
        {DAY_KEYS.map((key, day) => {
          const ranges = value[day] ?? [];
          const open = ranges.length > 0;
          const dayIssue = [...issues.entries()].find(([path]) => path.startsWith(`hours.${day}`));
          const errorId = `${baseId}-${key}-error`;
          return (
            <li
              key={key}
              className="grid gap-2 rounded-xl border border-border bg-surface-elevated p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span id={`${baseId}-${key}`} className="font-medium">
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
                  <span aria-hidden="true">{open ? t("open") : t("closed")}</span>
                </span>
              </div>
              {ranges.map((range, index) => (
                <div
                  key={index}
                  role="group"
                  aria-label={t("rangeLabel", { day: t(`days.${key}`), number: index + 1 })}
                  className="flex flex-wrap items-end gap-2"
                >
                  <label className="grid gap-1 text-sm">
                    {t("opens")}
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
                      className="h-11 w-32 text-base"
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    {t("closes")}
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
                      className="h-11 w-32 text-base"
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
                  variant="outline"
                  className="w-fit"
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
                <p id={errorId} className="text-sm font-medium text-destructive">
                  {dayIssue[1] === "overlapping_ranges" ? t("overlap") : t("invalidRange")}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
