import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { choose } from "./support/choose";
import { chooseTheme } from "./support/theme";

/**
 * The panel on a phone (Pixel 7): the bottom bar with the raised scanner and the "More" sheet,
 * the header's back arrow, the summary filter that applies itself and the customer list's
 * folded filters and "⋯" menu. Each open state passes axe in light and dark.
 */
test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => !isMobile, "phone layout only");

let page: Page;

async function expectNoAxeViolations(target: Page) {
  const results = await new AxeBuilder({ page: target })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  page = await context.newPage();
  await signUpAndConfirm(page, newAccount());
});

test.afterAll(async () => {
  await page.context().close();
});

const bottomBar = () => page.getByRole("navigation", { name: "Secciones del panel" });

test("the raised scanner button opens the scanner", async () => {
  await page.goto("/panel");
  await bottomBar().getByRole("link", { name: "Escáner" }).click();
  await expect(page).toHaveURL(/\/panel\/escaner$/);
  await expect(bottomBar().getByRole("link", { name: "Escáner" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("More opens a sheet with the other sections", async () => {
  await page.goto("/panel");
  await bottomBar().getByRole("button", { name: "Más" }).click();
  const sheet = page.getByRole("dialog", { name: "Más opciones" });
  await expect(sheet.getByRole("link")).toHaveText(["Analíticas", "Campañas", "Ajustes"]);
  await expectNoAxeViolations(page);
  await sheet.getByRole("link", { name: "Ajustes" }).click();
  await expect(page).toHaveURL(/\/panel\/ajustes$/);
  await expect(sheet).toBeHidden();
});

test("a settings page has a back arrow in the header", async () => {
  await page.goto("/panel/ajustes/comercio");
  const back = page.getByRole("banner").getByRole("link", { name: "Volver a Ajustes" });
  await back.click();
  await expect(page).toHaveURL(/\/panel\/ajustes$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Fidelly" })).toBeVisible();
});

test("the summary period applies itself", async () => {
  await page.goto("/panel");
  await choose(page, page.getByLabel("Período", { exact: true }), "Últimos 7 días");
  await expect(page).toHaveURL(/periodo=7d/);
});

test("customers: folded filters and the actions menu", async () => {
  await page.goto("/panel/clientes");
  await expect(page.getByLabel("Etiqueta", { exact: true })).toBeHidden();
  const toggle = page.getByRole("button", { name: "Filtros" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByLabel("Etiqueta", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Más acciones" }).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    /Configurar cumpleaños|Cumpleaños: activo/,
    "Administrar etiquetas",
  ]);
  await expectNoAxeViolations(page);
  await page.getByRole("menuitem", { name: "Administrar etiquetas" }).click();
  await expect(page).toHaveURL(/\/panel\/ajustes\/etiquetas$/);
});

test("the open states pass axe in dark", async () => {
  await chooseTheme(page, "dark");
  await page.goto("/panel/clientes");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Filtros" }).click();
  await expectNoAxeViolations(page);
  await bottomBar().getByRole("button", { name: "Más" }).click();
  await expect(page.getByRole("dialog", { name: "Más opciones" })).toBeVisible();
  await expectNoAxeViolations(page);
});
