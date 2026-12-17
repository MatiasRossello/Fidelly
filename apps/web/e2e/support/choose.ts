import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Picks an option in the panel's drop-down list (Choice): open it, click the option, check it.
 * Opening is retried: before hydration the server's look-alike button does not open anything.
 */
export async function choose(page: Page, trigger: Locator, option: string): Promise<void> {
  const item = page.getByRole("option", { name: option, exact: true });
  await expect(async () => {
    if (!(await item.isVisible())) await trigger.click();
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await item.click();
  await expect(trigger).toHaveText(option);
}
