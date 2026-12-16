import type { BrowserContext, Page } from "@playwright/test";

/** next-themes' default storage key; the app does not override it. */
const THEME_STORAGE_KEY = "theme";

/**
 * Picks the theme the way a user does (the saved choice), since the app ignores the system
 * preference and starts in light (CLAUDE.md §7). Applies from the next navigation on; when
 * called again on the same page or context, the latest call wins.
 */
export async function chooseTheme(target: Page | BrowserContext, theme: "light" | "dark") {
  await target.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [THEME_STORAGE_KEY, theme] as const,
  );
}
