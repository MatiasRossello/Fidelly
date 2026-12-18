"use client";

import type { LucideIcon } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import type { ProgramView } from "./program-views";

export interface ViewTab {
  readonly id: ProgramView;
  readonly label: string;
  readonly icon: LucideIcon;
}

export const tabId = (view: ProgramView) => `program-tab-${view}`;
export const panelId = (view: ProgramView) => `program-panel-${view}`;

/**
 * The program's tabs, as a segmented control. Keyboard: the arrows, Home and End move between
 * tabs (WAI-ARIA tabs pattern, automatic activation).
 */
export function ViewTabs({
  label,
  tabs,
  value,
  onChange,
}: {
  readonly label: string;
  readonly tabs: readonly ViewTab[];
  readonly value: ProgramView;
  readonly onChange: (view: ProgramView) => void;
}) {
  const refs = useRef(new Map<ProgramView, HTMLButtonElement>());
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === value);
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    const target = next === null ? undefined : tabs[next];
    if (!target) return;
    event.preventDefault();
    onChange(target.id);
    refs.current.get(target.id)?.focus();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={move}
      className="flex w-full gap-1 rounded-2xl bg-primary-soft/70 p-1 sm:w-fit"
    >
      {tabs.map(({ id, label: tabLabel, icon: Icon }) => {
        const selected = id === value;
        return (
          <button
            key={id}
            ref={(element) => {
              if (element) refs.current.set(id, element);
              else refs.current.delete(id);
            }}
            type="button"
            role="tab"
            id={tabId(id)}
            aria-selected={selected}
            aria-controls={panelId(id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              onChange(id);
            }}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-none ${
              selected
                ? "bg-surface text-foreground shadow-card"
                : "text-primary-soft-foreground hover:bg-surface/60"
            }`}
          >
            <Icon aria-hidden="true" className="size-4" />
            {tabLabel}
          </button>
        );
      })}
    </div>
  );
}
