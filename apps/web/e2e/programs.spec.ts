import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { choose } from "./support/choose";
import { chooseTheme } from "./support/theme";
import { rewardField } from "./support/program-form";

/**
 * The program page: tabs (Tarjeta, Compartir, Opciones) kept in the URL, the − / + stamp
 * counter and the ready-made colours on the live preview, and the save bar that shows only
 * while there are changes. Every tab passes axe in light and dark, on desktop and phone.
 */
test.describe.configure({ mode: "serial" });

let page: Page;
let programUrl = "";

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
  await page.goto("/panel/programas/nuevo?editor=completo");
  await page.getByLabel("Nombre del programa").fill("Diez cafés");
  await rewardField(page).fill("Un café gratis");
  await choose(page, page.getByLabel("Sucursal"), "Centro");
  await page.getByRole("button", { name: "Crear programa" }).click();
  await expect(page).toHaveURL(/creado=1/, { timeout: 30_000 });
  programUrl = new URL(page.url()).pathname;
});

test.afterAll(async () => {
  await page.context().close();
});

const preview = () => page.getByTestId("preview-iphone");
const saveBar = () => page.getByRole("button", { name: "Guardar cambios" });

test("the stamp counter and a colour set change the preview; the save bar comes and goes", async () => {
  await page.goto(programUrl);
  await expect(preview()).toContainText("3/10");
  await expect(saveBar()).toHaveCount(0);

  await page.getByRole("button", { name: "Un sello más" }).click();
  await expect(page.getByLabel("Sellos para el premio")).toHaveValue("11");
  await expect(preview()).toContainText("3/11");
  await expect(saveBar()).toBeVisible();

  // Discarding goes back to what was saved.
  await page.getByRole("button", { name: "Descartar" }).click();
  await expect(preview()).toContainText("3/10");
  await expect(saveBar()).toHaveCount(0);

  const plum = page.getByRole("radio", { name: "Ciruela" });
  await page.locator("label").filter({ has: plum }).click();
  await expect(plum).toBeChecked();
  await expect(preview()).toHaveCSS("background-color", "rgb(36, 29, 50)");
  // Nothing wider than the screen: the colours and icons scroll sideways inside their rows.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
  await saveBar().click();
  await expect(
    page.getByRole("status").filter({ hasText: "Los cambios se guardaron" }),
  ).toBeVisible();
  await expect(saveBar()).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("radio", { name: "Ciruela" })).toBeChecked();
});

test("the tabs work with the keyboard and stay in the URL", async () => {
  await page.goto(programUrl);
  await page.getByRole("tab", { name: "Tarjeta" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Compartir" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Compartir", selected: true })).toBeVisible();
  await expect(page).toHaveURL(/vista=compartir/);
  await expect(page.getByLabel("Link de alta")).toHaveValue(/\/unirse\//);
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Opciones", selected: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("tab", { name: "Opciones", selected: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Tiempo entre sellos/ })).toContainText("10 min");
});

test("the reward is typed on the card and the stamps open the partial reward", async () => {
  await page.goto(programUrl);
  const reward = preview().getByLabel("Premio", { exact: true });
  await reward.fill("Una medialuna");
  await reward.press("Enter");
  await expect(reward).not.toBeFocused();
  await expect(saveBar()).toBeVisible();
  await preview().getByRole("button", { name: "Sello 4: agregar un premio parcial" }).click();
  await expect(page.getByRole("dialog", { name: "Premio en el sello 4" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Descartar" }).click();
  await expect(reward).toHaveValue("Un café gratis");
});

test("each option opens in its sheet; a mistake there opens it on save", async () => {
  await page.goto(`${programUrl}?vista=opciones`);
  await page.getByRole("button", { name: /Tiempo entre sellos/ }).click();
  const sheet = page.getByRole("dialog", { name: "Tiempo entre sellos" });
  await expect(sheet.getByRole("radio", { name: "10 min" })).toBeChecked();
  await sheet.getByRole("radio", { name: "Otro tiempo" }).click();
  await sheet.getByLabel("Minutos de espera").fill("5000");
  await sheet.getByRole("button", { name: "Listo" }).click();
  await expect(sheet).toBeHidden();
  await saveBar().click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel("Minutos de espera")).toHaveAttribute("aria-invalid", "true");
  await sheet.getByRole("button", { name: "Listo" }).click();
  await page.getByRole("button", { name: "Descartar" }).click();
  await expect(page.getByRole("button", { name: /Tiempo entre sellos/ })).toContainText("10 min");
});

test("every tab passes axe, in light and dark", async () => {
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    for (const view of ["tarjeta", "compartir", "opciones"]) {
      await page.goto(`${programUrl}?vista=${view}`);
      await expect(page.getByRole("tabpanel")).toBeVisible();
      await expectNoAxeViolations();
    }
    await page.goto(programUrl);
    await page.getByRole("button", { name: "Más acciones" }).click();
    await expect(page.getByRole("menuitem", { name: "Archivar" })).toBeVisible();
    await expectNoAxeViolations();
    await page.keyboard.press("Escape");
  }
  await chooseTheme(page, "light");
});
