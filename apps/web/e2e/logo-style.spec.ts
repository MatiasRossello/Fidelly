import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { choose } from "./support/choose";
import { twoColourPng } from "./support/png";
import { chooseTheme } from "./support/theme";
import { rewardField } from "./support/program-form";

/**
 * The "Del logo" card style (ADR 0014): with a logo, a new program starts from its colours and
 * a gradient on the stamp strip; a ready-made set takes it away and it comes back with a tap.
 */
test.describe.configure({ mode: "serial" });

let page: Page;
const OUT = process.env.FIDELLY_SHOTS;

async function expectNoAxeViolations() {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  page = await context.newPage();
  await signUpAndConfirm(page, newAccount());
  await page.goto("/panel/ajustes/sucursales/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill("Centro");
  await page.getByLabel("Calle").fill("Av. Corrientes");
  await page.getByLabel("Número").fill("1234");
  await page.getByLabel("Ciudad o localidad").fill("Buenos Aires");
  await page.getByLabel("Código postal").fill("1043");
  await page.getByRole("button", { name: "Crear sucursal" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Centro" })).toBeVisible();
  // A red logo with a blue detail.
  await page.goto("/panel/ajustes/comercio");
  await page.getByLabel("Logo del comercio").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: twoColourPng(96, 96, "#D7263D", "#1B4F9C"),
  });
  await expect(page.getByRole("img", { name: "Logo del comercio actual" })).toBeVisible();
});

test.afterAll(async () => {
  await page.context().close();
});

const fromLogo = () => page.getByRole("radio", { name: "Del logo" });
const strip = () => page.getByTestId("preview-strip");

test("a new program starts from the logo's colours, with a gradient strip", async () => {
  await page.goto("/panel/programas/nuevo?editor=completo");
  await expect(fromLogo()).toBeChecked();
  await expect(strip()).toHaveAttribute("data-gradient", /^#[0-9A-F]{6} #[0-9A-F]{6}$/);
  if (OUT) await page.screenshot({ path: `${OUT}/logo-new.png`, fullPage: true });
  // Nothing wider than the screen (the side-scrolling rows stay inside).
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);

  // A ready-made set takes the gradient away; "Del logo" brings it back.
  await page
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "Violeta" }) })
    .click();
  await expect(strip()).not.toHaveAttribute("data-gradient", /.+/);
  await page.locator("label").filter({ has: fromLogo() }).click();
  await expect(strip()).toHaveAttribute("data-gradient", /.+/);

  await page.getByLabel("Nombre del programa").fill("Diez cafés");
  await rewardField(page).fill("Un café gratis");
  await choose(page, page.getByLabel("Sucursal"), "Centro");
  await page.getByRole("button", { name: "Crear programa" }).click();
  await expect(page).toHaveURL(/creado=1/, { timeout: 30_000 });
  await page.reload();
  await expect(fromLogo()).toBeChecked();
  await expect(strip()).toHaveAttribute("data-gradient", /.+/);
});

test("the gradient can be changed by hand", async () => {
  await page.getByRole("button", { name: "Personalizado" }).click();
  await expect(page.getByRole("switch", { name: "Degradé en los sellos" })).toBeChecked();
  await page.getByLabel("Hasta").fill("#1F4D3A");
  await expect(fromLogo()).not.toBeChecked();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toHaveCount(0);
  await page.reload();
  await expect(strip()).toHaveAttribute("data-gradient", / #1F4D3A$/);
  if (OUT) {
    await page.screenshot({
      path: `${OUT}/edit-card-${test.info().project.name}.png`,
      fullPage: true,
    });
    await page.getByRole("tab", { name: "Opciones" }).click();
    await page.screenshot({ path: `${OUT}/edit-options-${test.info().project.name}.png` });
    await page.getByRole("button", { name: /Tiempo entre sellos/ }).click();
    await page.screenshot({ path: `${OUT}/edit-sheet-${test.info().project.name}.png` });
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Tarjeta" }).click();
  }
});

test("the style picker passes axe, in light and dark", async () => {
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    await page.goto("/panel/programas/nuevo?editor=completo");
    await expect(fromLogo()).toBeChecked();
    if (OUT) await page.screenshot({ path: `${OUT}/logo-${theme}.png` });
    await expectNoAxeViolations();
  }
  await chooseTheme(page, "light");
});
