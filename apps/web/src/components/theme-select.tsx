"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId, useSyncExternalStore } from "react";

const themes = ["system", "light", "dark"] as const;

const subscribeNoop = () => () => undefined;

/** Native select: keyboard and screen-reader friendly without extra code. */
export function ThemeSelect() {
  const t = useTranslations("theme");
  const id = useId();
  const { theme, setTheme } = useTheme();
  // The stored theme is only known on the client; render the default on the server.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="text-muted-foreground">
        {t("label")}
      </label>
      <select
        id={id}
        value={mounted ? (theme ?? "system") : "system"}
        onChange={(event) => {
          setTheme(event.target.value);
        }}
        className="h-9 rounded-md border border-input bg-surface px-2 text-foreground"
      >
        {themes.map((value) => (
          <option key={value} value={value}>
            {t(value)}
          </option>
        ))}
      </select>
    </div>
  );
}
