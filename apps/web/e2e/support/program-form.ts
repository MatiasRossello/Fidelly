import type { Page } from "@playwright/test";

/**
 * The program form's own "Premio" field. The card preview has an editable "Premio" too (it
 * changes the same value); the form's field is the one with the hint under it.
 */
export function rewardField(page: Page) {
  return page
    .getByRole("textbox", { name: "Premio", exact: true })
    .and(page.locator("[aria-describedby]"));
}
