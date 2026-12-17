import AxeBuilder from "@axe-core/playwright";
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { ownClientIp } from "./support/client-ip";
import { openDatabase } from "./support/database";

/**
 * Fase 3 end to end (FASES.md): at the counter the owner scans a card, adds stamps, completes it
 * and redeems the reward; manual adjustment and pass reissue from the customer page; everything
 * in the activity log. Real Supabase, Upstash and Turnstile (official test keys); the Apple pass
 * signed with the self-signed stand-in. The QR is typed in the code field, as a USB reader does:
 * headless browsers have no camera.
 */
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(({ isMobile }) => isMobile, "the flow opens its own phone contexts");

const sql = openDatabase();
const android = devices["Pixel 7"];
const iphone = devices["iPhone 15"];
const email = `cliente-${randomUUID()}@example.com`;

let owner: BrowserContext;
let stranger: BrowserContext;
/** Closed in afterAll, also when beforeAll stopped halfway. */
const opened: BrowserContext[] = [];
let customerId = "";
let publicToken = "";
const cspViolations: string[] = [];

async function trackCsp(page: Page) {
  await page.exposeFunction("__reportCsp", (line: string) => cspViolations.push(line));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void (window as unknown as { __reportCsp: (line: string) => Promise<void> }).__reportCsp(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
}

async function createBranch(page: Page, name: string) {
  await page.goto("/panel/ajustes/sucursales/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByLabel("Calle").fill("Av. Corrientes");
  await page.getByLabel("Número").fill("1234");
  await page.getByLabel("Ciudad o localidad").fill("Buenos Aires");
  await page.getByLabel("Código postal").fill("1043");
  await page.getByRole("button", { name: "Crear sucursal" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 15_000 });
}

async function joinFromAndroid(browser: Browser, joinPath: string) {
  const context = await browser.newContext({
    ...android,
    locale: "es-AR",
    extraHTTPHeaders: ownClientIp(),
  });
  const page = await context.newPage();
  await page.goto(joinPath);
  await page.getByLabel("Nombre", { exact: true }).fill("Ana");
  await page.getByLabel("Apellido").fill("Pérez");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Día", { exact: true }).selectOption("20");
  await page.getByLabel("Mes", { exact: true }).selectOption("5");
  await page.getByLabel("Año", { exact: true }).selectOption("1990");
  await page.getByLabel(/Acepto la política de privacidad/).check();
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Obtener mi tarjeta" }).click();
  // The sign-up verifies the captcha with Cloudflare: slower than 5 s on a cold CI runner.
  await expect(page.getByRole("status").filter({ hasText: "Revisá tu wallet." })).toBeVisible({
    timeout: 15_000,
  });
  await context.close();
}

test.beforeAll(async ({ browser, isMobile }) => {
  test.skip(isMobile, "the flow opens its own phone contexts");
  // Two accounts, three branches, a program and a sign-up: more than the default hook budget.
  test.setTimeout(120_000);
  owner = await browser.newContext();
  opened.push(owner);
  const page = await owner.newPage();
  await signUpAndConfirm(page, newAccount());
  await createBranch(page, "Centro");
  const joinPath = new URL(await page.getByLabel("Link de alta").inputValue()).pathname;
  await createBranch(page, "Norte");

  await page.goto("/panel/programas/nuevo");
  await page.getByLabel("Nombre del programa").fill("Dos cafés");
  await page.getByLabel("Premio", { exact: true }).fill("Un café gratis");
  await page.getByLabel("Sellos para el premio").fill("2");
  await page.getByLabel("Sucursal").selectOption({ label: "Centro" });
  // A partial reward at the first stamp: the scanner announces it (ADR 0011).
  await page.getByRole("button", { name: "Sello 1: agregar un premio parcial" }).click();
  await page.getByRole("dialog").getByLabel("Premio", { exact: true }).fill("10 % off");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar premio" }).click();
  await page.getByRole("button", { name: "Crear programa" }).click();
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  await page.close();

  await joinFromAndroid(browser, joinPath);
  const [card] = await sql<{ public_token: string; customer_id: string }[]>`
    select c.public_token, c.customer_id from public.cards c
    join public.customers u on u.id = c.customer_id where u.email = ${email}`;
  publicToken = card?.public_token ?? "";
  customerId = card?.customer_id ?? "";
  expect(publicToken).not.toBe("");

  stranger = await browser.newContext();
  opened.push(stranger);
  const other = await stranger.newPage();
  await signUpAndConfirm(other, newAccount());
  await createBranch(other, "Sur");
  await other.close();
});

test.afterAll(async () => {
  await Promise.all(opened.map((context) => context.close()));
  await sql.end();
});

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

async function scan(page: Page, branch: string | null) {
  await page.goto("/panel/escaner");
  if (branch !== null) {
    // The scanner restores the last branch once hydrated: choose after that, then check it.
    await page.waitForLoadState("networkidle");
    const select = page.getByLabel("Sucursal");
    await select.selectOption({ label: branch });
    await expect(select.locator("option:checked")).toHaveText(branch);
  }
  await page.getByLabel("Código de la tarjeta").fill(publicToken);
  await page.getByRole("button", { name: "Buscar tarjeta" }).click();
}

async function cardRow() {
  const [row] = await sql<{ stamps: number; cycle: number; status: string; platform: string }[]>`
    select stamps, cycle, status, platform from public.cards where public_token = ${publicToken}`;
  return row;
}

test("scanner: a stamp, a double tap counts once, and the next one is too soon", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await scan(page, "Centro");
  const result = page.getByRole("article", { name: "Tarjeta escaneada" });
  await expect(result).toContainText("Ana");
  await expect(result).toContainText("0 de 2 sellos");
  await expect(result).toContainText("Próximo premio en el sello 1: 10 % off");
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Sumar sello" }).dblclick();
  await expect(page.getByText("Listo: 1 de 2 sellos.")).toBeVisible();
  await expect(page.getByTestId("milestone-reached")).toHaveText(
    "¡Premio parcial! Entregale: 10 % off",
  );
  await expect.poll(cardRow).toMatchObject({ stamps: 1, cycle: 1 });
  const scans = await sql<{ count: number }[]>`
    select count(*)::int as count from public.stamp_events e
    join public.cards c on c.id = e.card_id where c.public_token = ${publicToken}`;
  expect(scans[0]?.count).toBe(1);

  await page.getByRole("button", { name: "Sumar sello" }).click();
  await expect(
    page.getByText(/Ya sumó un sello hace poco\. Vas a poder sumar otro en/),
  ).toBeVisible();
  expect(await cardRow()).toMatchObject({ stamps: 1 });
  await page.close();
});

test("a card of another branch or another business is refused", async () => {
  const page = await owner.newPage();
  await scan(page, "Norte");
  await expect(page.getByText("Esta tarjeta es de otra sucursal")).toBeVisible();
  await page.close();

  const other = await stranger.newPage();
  await scan(other, null);
  await expect(other.getByText("No encontramos esa tarjeta en tu comercio.")).toBeVisible();
  await other.close();
  expect(await cardRow()).toMatchObject({ stamps: 1 });
});

test("customer page: manual adjustment with a reason completes the card", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await page.goto("/panel/clientes");
  await page.getByLabel("Buscar por nombre o email").fill(email.toUpperCase());
  await page.getByRole("button", { name: "Aplicar" }).click();
  await page.getByRole("link", { name: /Ana Pérez/ }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/clientes/${customerId}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Ana Pérez" })).toBeVisible();
  await expect(page.getByText("1 de 2 sellos")).toBeVisible();
  await expect(page.getByText("Sello sumado")).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByLabel("Sellos a sumar o quitar").fill("1");
  await page.getByLabel("Motivo").fill("Sello olvidado ayer");
  await page.getByRole("button", { name: "Guardar ajuste" }).click();
  await expect(page.getByText("Ajuste guardado: 2 de 2 sellos.")).toBeVisible();
  await expect(page.getByText("Ajuste manual: +1 sello")).toBeVisible();
  await expect(page.getByText("Sello olvidado ayer")).toBeVisible();
  expect(await cardRow()).toMatchObject({ stamps: 2, status: "reward_available" });
  await page.close();
});

test("scanner: redeem with confirmation, and the card starts over", async () => {
  const page = await owner.newPage();
  await scan(page, "Centro");
  await expect(page.getByText("Premio disponible: Un café gratis")).toBeVisible();
  await page.getByRole("button", { name: "Canjear premio" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("¿Canjear el premio de Ana?");
  await dialog.getByRole("button", { name: "Canjear", exact: true }).click();
  await expect(page.getByText("Premio canjeado. La tarjeta empieza de nuevo.")).toBeVisible();
  expect(await cardRow()).toMatchObject({ stamps: 0, cycle: 2, status: "in_progress" });
  const redemptions = await sql<{ count: number }[]>`
    select count(*)::int as count from public.redemptions r
    join public.cards c on c.id = r.card_id where c.public_token = ${publicToken}`;
  expect(redemptions[0]?.count).toBe(1);
  await page.close();
});

test("reissue: the QR link gives the iPhone its pass and moves the card", async ({ browser }) => {
  const page = await owner.newPage();
  await page.goto(`/panel/clientes/${customerId}`);
  await page.getByRole("button", { name: "Para iPhone" }).click();
  await expect(page.getByAltText("QR para agregar el pase a la wallet")).toBeVisible();
  const link = await page
    .getByRole("link", { name: "Link del pase (para copiar)" })
    .getAttribute("href");
  expect(link).toMatch(/\/api\/wallet\/pass\/[A-Za-z0-9_-]{43}$/);
  await expect.poll(cardRow).toMatchObject({ platform: "apple", stamps: 0, cycle: 2 });
  await page.close();

  const phone = await browser.newContext({ ...iphone });
  const redirect = await phone.request.get(link ?? "", { maxRedirects: 0 });
  expect(redirect.status()).toBe(303);
  expect(redirect.headers().location).toMatch(/\/api\/wallet\/apple\/[^/]+$/);
  const pass = await phone.request.get(link ?? "");
  expect(pass.status()).toBe(200);
  expect(pass.headers()["content-type"]).toBe("application/vnd.apple.pkpass");

  const expired = await phone.request.get(`/api/wallet/pass/${"x".repeat(43)}`, {
    maxRedirects: 0,
  });
  expect(expired.headers().location).toMatch(/\/pase\/vencido$/);
  await phone.close();
});

test("everything is in the activity log", async () => {
  const page = await owner.newPage();
  await page.goto("/panel/ajustes/actividad");
  for (const action of [
    "Sello sumado",
    "Ajuste manual de sellos",
    "Premio canjeado",
    "Pase reemitido",
  ]) {
    await expect(page.getByText(action, { exact: true }).first()).toBeVisible();
  }
  await page.close();
});

for (const [locale, colorScheme] of [
  ["es", "dark"],
  ["en", "light"],
  ["en", "dark"],
] as const) {
  test(`scanner and customer page on a phone (${locale}, ${colorScheme}): no accessibility violations`, async ({
    browser,
  }) => {
    const state = await owner.storageState();
    const context = await browser.newContext({ ...android, colorScheme, storageState: state });
    const page = await context.newPage();
    await trackCsp(page);
    const prefix = locale === "es" ? "" : "/en";
    await page.goto(`${prefix}/panel/escaner`);
    // Wait for hydration: until React owns the form, the field can briefly exist twice.
    await page.waitForLoadState("networkidle");
    await page.getByLabel(locale === "es" ? "Código de la tarjeta" : "Card code").fill(publicToken);
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: locale === "es" ? "Sumar sello" : "Add stamp" }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto(`${prefix}/panel/clientes/${customerId}`);
    await expect(page.getByRole("heading", { level: 1, name: "Ana Pérez" })).toBeVisible();
    await expectNoAxeViolations(page);
    await context.close();
  });
}

test("no Content Security Policy violations in any of the above", () => {
  expect(cspViolations).toEqual([]);
});
