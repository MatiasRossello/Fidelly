import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { chooseTheme } from "./support/theme";

/**
 * Empty, accessible panel (FASES.md Fase 0, criterion 8): every section passes axe in light and
 * dark, Spanish and English, on desktop and phone; navigation works with the keyboard alone.
 * One real account per project, created through the real sign-up flow.
 */
const sections = [
  { path: "/panel", heading: { es: "Hola,", en: "Hi," } },
  { path: "/panel/clientes", heading: { es: "Clientes", en: "Customers" } },
  { path: "/panel/analiticas", heading: { es: "Analíticas", en: "Analytics" } },
  { path: "/panel/programas", heading: { es: "Programas", en: "Programs" } },
  { path: "/panel/escaner", heading: { es: "Escáner", en: "Scanner" } },
  { path: "/panel/campanas", heading: { es: "Campañas", en: "Campaigns" } },
  { path: "/panel/ajustes", heading: { es: "Ajustes", en: "Settings" } },
  { path: "/panel/ajustes/comercio", heading: { es: "Comercio", en: "Business" } },
  { path: "/panel/ajustes/cuenta", heading: { es: "Cuenta", en: "Account" } },
  { path: "/panel/ajustes/sucursales", heading: { es: "Sucursales", en: "Branches" } },
  { path: "/panel/ajustes/sucursales/nueva", heading: { es: "Nueva sucursal", en: "New branch" } },
  { path: "/panel/ajustes/app", heading: { es: "Instalar app", en: "Install app" } },
  {
    path: "/panel/ajustes/actividad",
    heading: { es: "Registro de actividad", en: "Activity log" },
  },
] as const;

const stateDir = mkdtempSync(path.join(tmpdir(), "fidelly-e2e-"));
const storageState = path.join(stateDir, "owner.json");

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  // Starts logged out: test.use() options also apply here, and the file does not exist yet.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await signUpAndConfirm(page, newAccount());
  await context.storageState({ path: storageState });
  await context.close();
});

test.afterAll(() => {
  rmSync(stateDir, { recursive: true, force: true });
});

test.use({ storageState });

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

test.describe("panel sections accessibility (axe, WCAG 2.2 AA)", () => {
  for (const locale of ["es", "en"] as const) {
    for (const theme of ["light", "dark"] as const) {
      test(`${locale} · ${theme}`, async ({ page }) => {
        await chooseTheme(page, theme);
        for (const section of sections) {
          const url = locale === "es" ? section.path : `/en${section.path}`;
          await page.goto(url);
          await expect(page.locator("html")).toHaveClass(new RegExp(theme));
          await expect(page.getByRole("heading", { level: 1 })).toContainText(
            section.heading[locale],
          );
          await expectNoAxeViolations(page);
        }
      });
    }
  }
});

test.describe("install the panel as an app", () => {
  test("manifest opens the panel in its own window; Ajustes explains how", async ({
    page,
    request,
    isMobile,
  }) => {
    test.skip(isMobile, "installing in a window is a computer feature");
    const response = await request.get("/manifest.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as {
      display: string;
      start_url: string;
      icons: { sizes: string }[];
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/panel");
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"]);
    for (const icon of ["/brand/app-192.png", "/brand/app-512.png"]) {
      expect((await request.get(icon)).ok()).toBe(true);
    }

    await page.goto("/panel/ajustes");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      /manifest\.webmanifest/,
    );
    await page.getByRole("link", { name: /Instalar app/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Instalar app");
    // Headless Chromium makes no install offer: the page shows the browser's own steps.
    await expect(page.getByText("Cómo instalarla")).toBeVisible();
  });
});

test.describe("panel navigation", () => {
  test("keyboard only: skip link, sections and current page", async ({ page, isMobile }) => {
    test.skip(isMobile, "the sidebar is the desktop navigation");
    await page.goto("/panel");

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Saltar al contenido" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();

    const nav = page.getByRole("navigation", { name: "Secciones del panel" });
    await expect(nav.getByRole("link", { name: "Resumen" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // From the business name (after the Fidelly mark), Tab walks the menu in order; Enter opens
    // the section.
    await page.getByRole("complementary").getByRole("link").nth(1).focus();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link", { name: "Resumen" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link", { name: "Clientes" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/panel\/clientes$/);
    await expect(nav.getByRole("link", { name: "Clientes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("heading", { name: "Todavía no hay clientes" })).toBeVisible();
  });

  test("phone: bottom bar and the More sheet", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the bottom bar is the phone navigation");
    await page.goto("/panel");
    const nav = page.getByRole("navigation", { name: "Secciones del panel" });
    await nav.getByRole("link", { name: "Escáner" }).click();
    await expect(page).toHaveURL(/\/panel\/escaner$/);

    await nav.getByRole("button", { name: "Más" }).click();
    const sheet = page.getByRole("dialog", { name: "Más opciones" });
    await expect(sheet).toBeVisible();
    await expectNoAxeViolations(page);
    await sheet.getByRole("link", { name: "Campañas" }).click();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/panel\/campanas$/);

    await nav.getByRole("button", { name: "Más" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
