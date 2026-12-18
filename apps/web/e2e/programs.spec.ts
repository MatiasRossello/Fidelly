import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { choose } from "./support/choose";
import { chooseTheme } from "./support/theme";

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
  await page.goto("/panel/programas/nuevo");
  await page.getByLabel("Nombre del programa").fill("Diez cafés");
  await page.getByLabel("Premio", { exact: true }).fill("Un café gratis");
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
  await expect(
    page.getByRole("switch", { name: "Avisar cuando el cliente pase cerca" }),
  ).toBeVisible();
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
