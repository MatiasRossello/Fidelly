import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { chooseTheme } from "./support/theme";

/**
 * "Nuevo programa" opens a wizard: one question per screen, with the card taking shape beside
 * it. The partial rewards are added on the stamps step, right on the page; at the end the
 * program is created and activated and the "Compartir" tab opens. Each step passes axe.
 */
test.describe.configure({ mode: "serial" });

let page: Page;

async function expectNoAxeViolations() {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

const next = () => page.getByRole("button", { name: "Siguiente" }).click();
const question = (name: RegExp) => page.getByRole("heading", { level: 1, name });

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
});

test.afterAll(async () => {
  await page.context().close();
});

test("leaving with answers asks first", async () => {
  await page.goto("/panel/programas");
  await page.getByRole("link", { name: "Nuevo programa" }).click();
  // A single branch: the wizard starts at the reward.
  await expect(question(/¿Qué gana tu cliente/)).toBeVisible();
  await page.getByLabel("Premio", { exact: true }).fill("Algo");
  await page.getByRole("button", { name: "Salir" }).click();
  const confirm = page.getByRole("dialog", { name: "¿Salir sin crear el programa?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Seguir creando" }).click();
  await expect(page.getByLabel("Premio", { exact: true })).toHaveValue("Algo");
});

test("a program made one question at a time, created and activated", async () => {
  test.setTimeout(120_000);
  await page.goto("/panel/programas/nuevo");
  const preview = page.getByTestId("preview-iphone");

  // An empty answer does not move on.
  await next();
  await expect(page.getByText("Escribí el premio (entre 2 y 120 caracteres).")).toBeVisible();
  await page.getByLabel("Premio", { exact: true }).fill("Un café gratis");
  await expect(preview).toContainText("Un café gratis");
  await expectNoAxeViolations();
  await page.getByLabel("Premio", { exact: true }).press("Enter");

  // Stamps and, on the same screen, the rewards on the way (no dialog).
  await expect(question(/¿Cuántos sellos/)).toBeVisible();
  await page.getByText("8 sellos", { exact: true }).click();
  await expect(preview).toContainText("3/8");
  const onTheWay = page.getByRole("region", { name: "Premios en el camino (opcional)" });
  await expect(onTheWay.getByLabel("Sello", { exact: true })).toContainText("Sello 4");
  await onTheWay.getByLabel("Premio", { exact: true }).fill("10 % off");
  await onTheWay.getByLabel("Premio", { exact: true }).press("Enter");
  await expect(onTheWay.getByRole("listitem")).toContainText(["10 % off"]);
  await expect(preview).toContainText("10 % off");
  await expect(page.getByRole("dialog", { name: /Premio en el sello/ })).toHaveCount(0);
  await expectNoAxeViolations();
  await next();

  await expect(question(/Elegí cómo se ve la tarjeta/)).toBeVisible();
  await next();

  // Without a confirmed pin the proximity notice cannot be turned on: the step says so.
  await expect(question(/avisarle al cliente/)).toBeVisible();
  await expect(page.getByText(/primero confirmá la ubicación de la sucursal/)).toBeVisible();
  await next();

  // One day between stamps to start with.
  await expect(question(/entre un sello y otro/)).toBeVisible();
  await expect(page.getByRole("radio", { name: "1 día" })).toBeChecked();
  await next();

  await expect(question(/términos y condiciones/)).toBeVisible();
  await next();

  // The name comes from the answers.
  await expect(page.getByLabel("Nombre del programa")).toHaveValue("8 sellos, Un café gratis");
  await next();

  await expect(question(/revisá tu programa/)).toBeVisible();
  await expect(page.getByText("Sello 4: 10 % off")).toBeVisible();
  await expectNoAxeViolations();
  await page.getByRole("button", { name: "Crear y activar" }).click();

  await expect(page).toHaveURL(/creado=1&vista=compartir/, { timeout: 30_000 });
  await expect(
    page.getByRole("heading", { level: 1, name: "8 sellos, Un café gratis" }),
  ).toBeVisible();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
});

test("the wizard passes axe in dark mode and in English", async () => {
  await chooseTheme(page, "dark");
  await page.goto("/en/panel/programas/nuevo");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoAxeViolations();
  await chooseTheme(page, "light");
});
