import AxeBuilder from "@axe-core/playwright";
import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { createHmac, randomUUID } from "node:crypto";
import { alert, newAccount, signUpAndConfirm } from "./support/accounts";
import { TEST_PASS_TYPE } from "./support/apple";
import { ownClientIp } from "./support/client-ip";
import { openDatabase } from "./support/database";
import { chooseTheme } from "./support/theme";
import { rewardField } from "./support/program-form";

/**
 * Fase 2 end to end (FASES.md): the owner shares the branch's link and QR, a customer joins from
 * the phone and gets the button to add the card to the wallet. Real Supabase, Upstash and
 * Cloudflare Turnstile (official test keys), the Apple pass signed with a self-signed stand-in.
 */
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(({ isMobile }) => isMobile, "the flow opens its own phone contexts");

const sql = openDatabase();
const account = newAccount();
let owner: BrowserContext;
let joinPath = "";
let branchId = "";
let programId = "";

const android = devices["Pixel 7"];
const iphone = devices["iPhone 15"];

test.beforeAll(async ({ browser }) => {
  owner = await browser.newContext();
  const page = await owner.newPage();
  await signUpAndConfirm(page, account);

  await page.goto("/panel/ajustes/sucursales/nueva");
  await page.getByLabel("Nombre", { exact: true }).fill("Centro");
  await page.getByLabel("Calle").fill("Av. Corrientes");
  await page.getByLabel("Número").fill("1234");
  await page.getByLabel("Ciudad o localidad").fill("Buenos Aires");
  await page.getByLabel("Código postal").fill("1043");
  await page.getByRole("button", { name: "Crear sucursal" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Centro" })).toBeVisible({
    timeout: 15_000,
  });
  branchId = page.url().split("/").at(-1)?.split("?")[0] ?? "";

  await page.goto("/panel/programas/nuevo?editor=completo");
  await page.getByLabel("Nombre del programa").fill("Café de la casa");
  await rewardField(page).fill("Un café gratis");
  await page.getByRole("button", { name: "Crear programa" }).click();
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  programId = page.url().split("/").at(-1)?.split("?")[0] ?? "";
  await page.close();
});

test.afterAll(async () => {
  await owner.close();
  await sql.end();
});

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("iframe")
    .analyze();
  expect(results.violations).toEqual([]);
}

async function phone(
  browser: Browser,
  device: typeof android,
  extraHTTPHeaders: Record<string, string> = {},
) {
  const context = await browser.newContext({ ...device, locale: "es-AR", extraHTTPHeaders });
  const page = await context.newPage();
  const violations: string[] = [];
  await page.exposeFunction("__reportCsp", (line: string) => violations.push(line));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void (window as unknown as { __reportCsp: (line: string) => Promise<void> }).__reportCsp(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  return { context, page, violations };
}

async function fillAndSend(page: Page, email: string) {
  await page.getByLabel("Nombre", { exact: true }).fill("Ana");
  await page.getByLabel("Apellido").fill("Pérez");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Día", { exact: true }).selectOption("20");
  await page.getByLabel("Mes", { exact: true }).selectOption("5");
  await page.getByLabel("Año", { exact: true }).selectOption("1990");
  await page.getByLabel(/Acepto la política de privacidad/).check();
  // The Turnstile test key passes on its own; wait for its token before sending.
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 20_000,
  });
  // Pressed with the keyboard, not clicked: in Chromium posing as an iPhone, the Turnstile
  // widget shows a browser-mismatch error and grows while the click lands, so the click hits
  // its frame instead of the button. A real iPhone never shows that error.
  await page.getByRole("button", { name: "Obtener mi tarjeta" }).press("Enter");
}

async function cardsOf(email: string) {
  return sql<{ platform: string | null; status: string; card_id: string }[]>`
    select c.platform, c.status, c.id as card_id from public.cards c
    join public.customers u on u.id = c.customer_id
    where u.email = ${email} and c.branch_id = ${branchId}`;
}

test("the program page shares the sign-up link, the QR and a printable version", async () => {
  const page = await owner.newPage();
  await page.goto(`/panel/programas/${programId}`);
  await page.getByRole("tab", { name: "Compartir" }).click();
  const link = await page.getByLabel("Link de alta").inputValue();
  expect(link).toMatch(/\/unirse\/[a-z2-7]{10}$/);
  joinPath = new URL(link).pathname;
  // Activating the program left the empty strip ready for the first Google save link.
  const strips = await sql<{ count: number }[]>`
    select count(*)::int as count from storage.objects o
    join public.branches b on o.name like b.business_id::text || '/passes/%/strip-0.png'
    where o.bucket_id = 'brand-assets' and b.id = ${branchId}`;
  expect(strips[0]?.count).toBe(1);
  await expect(
    page.getByAltText("Código QR para sumarse a la tarjeta de este programa"),
  ).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar" }).click();
  await page.getByRole("menuitem", { name: "Vector SVG" }).click();
  expect((await download).suggestedFilename()).toBe("qr-alta-Café de la casa.svg");

  await page.getByRole("link", { name: "Imprimir" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "QR para imprimir" })).toBeVisible();
  await expect(page.getByTestId("signup-poster")).toContainText("Juntá sellos y ganá");
  await page.getByRole("link", { name: "Tarjetitas" }).click();
  await expect(page.getByRole("link", { name: "Tarjetitas" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(
    page.getByTestId("signup-poster").getByRole("img", { name: /Código QR/ }),
  ).toHaveCount(8);
  await expectNoAxeViolations(page);
  await page.close();
});

test("Android: the customer joins and gets the Google Wallet button", async ({ browser }) => {
  const { context, page, violations } = await phone(browser, android);
  await page.goto(joinPath);
  await expect(page.getByRole("heading", { level: 2, name: "Café de la casa" })).toBeVisible();
  await expect(page.getByLabel(/Quiero recibir novedades/)).not.toBeChecked();
  await expectNoAxeViolations(page);

  const email = `ana-${randomUUID()}@example.com`;
  await fillAndSend(page, email);
  // The sign-up verifies the captcha with Cloudflare: slower than 5 s on a cold CI runner.
  await expect(page.getByRole("status").filter({ hasText: "Revisá tu wallet." })).toBeVisible({
    timeout: 15_000,
  });

  const google = page.getByRole("link", { name: "Agregar a Google Wallet" });
  if (process.env.GOOGLE_WALLET_ISSUER_ID) {
    await expect(google).toHaveAttribute("href", /^https:\/\/pay\.google\.com\/gp\/v\/save\/ey/);
  } else {
    await expect(google).toHaveCount(0);
  }
  expect(violations).toEqual([]);

  const cards = await cardsOf(email);
  expect(cards.map((card) => [card.platform, card.status])).toEqual([["google", "in_progress"]]);
  const outbox = await sql<{ count: number }[]>`
    select count(*)::int as count from public.outbox_events
    where type = 'CardIssued' and payload->>'cardId' = ${cards[0]?.card_id ?? ""}`;
  expect(outbox[0]?.count).toBe(1);

  // Same email again: the same message, no second card, no wallet button.
  await page.goto(joinPath);
  await fillAndSend(page, email);
  // The sign-up verifies the captcha with Cloudflare: slower than 5 s on a cold CI runner.
  await expect(page.getByRole("status").filter({ hasText: "Revisá tu wallet." })).toBeVisible({
    timeout: 15_000,
  });
  await expect(google).toHaveCount(0);
  expect(await cardsOf(email)).toHaveLength(1);
  await context.close();
});

test("iPhone: the pass downloads, and the web service answers 200 then 304", async ({
  browser,
}) => {
  const { context, page } = await phone(browser, iphone);
  await page.goto(joinPath);
  const email = `beto-${randomUUID()}@example.com`;
  await fillAndSend(page, email);
  const button = page.getByRole("link", { name: "Agregar a Apple Wallet" });
  const href = await button.getAttribute("href");
  expect(href).toMatch(/^\/api\/wallet\/apple\//);

  const download = await page.request.get(href ?? "");
  expect(download.status()).toBe(200);
  expect(download.headers()["content-type"]).toBe("application/vnd.apple.pkpass");

  const [pass] = await sql<{ serial: string }[]>`
    select p.serial_number as serial from public.apple_passes p
    join public.cards c on c.id = p.card_id
    join public.customers u on u.id = c.customer_id where u.email = ${email}`;
  expect(pass).toBeDefined();
  // The pass carries this token; the server derives it the same way (wallet-apple auth-token).
  const token = createHmac("sha256", process.env.APPLE_PASS_AUTH_SECRET ?? "")
    .update(`apple-pass-auth:${pass?.serial ?? ""}`)
    .digest("base64url");
  const path = `/v1/passes/${TEST_PASS_TYPE}/${pass?.serial ?? ""}`;
  const latest = await page.request.get(path, { headers: { Authorization: `ApplePass ${token}` } });
  expect(latest.status()).toBe(200);
  const modified = latest.headers()["last-modified"] ?? "";
  expect(modified).not.toBe("");
  const unchanged = await page.request.get(path, {
    headers: { Authorization: `ApplePass ${token}`, "If-Modified-Since": modified },
  });
  expect(unchanged.status()).toBe(304);
  await context.close();
});

test("a computer gets a QR to open the page on the phone, not the form", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(joinPath);
  await expect(page.getByAltText("Código QR con el link de esta página")).toBeVisible();
  await expect(page.getByRole("button", { name: "Obtener mi tarjeta" })).toHaveCount(0);
  await expectNoAxeViolations(page);
  await context.close();
});

test("without JavaScript the page says why it is needed", async ({ browser }) => {
  const context = await browser.newContext({ ...android, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(joinPath);
  await expect(page.getByText(/necesitás tener JavaScript activado/)).toBeVisible();
  await context.close();
});

test("English page, dark theme: no accessibility violations", async ({ browser }) => {
  const context = await browser.newContext({ ...android });
  await chooseTheme(context, "dark");
  const page = await context.newPage();
  await page.goto(`/en${joinPath}`);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Get my card" })).toBeVisible();
  await expectNoAxeViolations(page);
  await context.close();
});

test("no Turnstile token: the server refuses and writes nothing", async ({ browser }) => {
  const { context, page } = await phone(browser, android);
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto(joinPath);
  const email = `sin-captcha-${randomUUID()}@example.com`;
  await page.getByLabel("Nombre", { exact: true }).fill("Caro");
  await page.getByLabel("Apellido").fill("Gómez");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Día", { exact: true }).selectOption("2");
  await page.getByLabel("Mes", { exact: true }).selectOption("1");
  await page.getByLabel("Año", { exact: true }).selectOption("1985");
  await page.getByLabel(/Acepto la política de privacidad/).check();
  await page.getByRole("button", { name: "Obtener mi tarjeta" }).click();
  await expect(alert(page, "No pudimos verificar que seas una persona")).toBeVisible();
  expect(await cardsOf(email)).toHaveLength(0);
  await context.close();
});

test("20 sign-ups in a row from the same IP hit the rate limit", async ({ browser }) => {
  // Its own address: exhausting the limit must not block the other sign-ups of the run.
  const { context, page } = await phone(browser, android, ownClientIp());
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await page.goto(joinPath);
  await page.getByLabel("Nombre", { exact: true }).fill("Dani");
  await page.getByLabel("Apellido").fill("Ruiz");
  await page.getByLabel("Día", { exact: true }).selectOption("4");
  await page.getByLabel("Mes", { exact: true }).selectOption("3");
  await page.getByLabel("Año", { exact: true }).selectOption("1980");
  await page.getByLabel(/Acepto la política de privacidad/).check();
  const answers: string[] = [];
  for (let attempt = 0; attempt < 20 && !answers.includes("rate_limited"); attempt += 1) {
    await page.getByLabel("Email").fill(`dani-${randomUUID()}@example.com`);
    const response = page.waitForResponse(
      (reply) => reply.request().method() === "POST" && reply.url().endsWith(joinPath),
    );
    await page.getByRole("button", { name: "Obtener mi tarjeta" }).click();
    const body = await (await response).text();
    answers.push(body.includes("rate_limited") ? "rate_limited" : "other");
  }
  expect(answers).toContain("rate_limited");
  await expect(alert(page, "Demasiados intentos")).toBeVisible();
  await context.close();
});
