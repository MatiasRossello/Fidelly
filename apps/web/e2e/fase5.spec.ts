import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { openDatabase } from "./support/database";
import { chooseTheme } from "./support/theme";

/**
 * Fase 5 end to end (FASES.md): a campaign reaches only customers with marketing consent and
 * only once a day, the scanner redeems a birthday benefit once, the public pages never ask for
 * the customer's location, and the new screens are accessible at three sizes in both themes.
 * Customers are seeded through the database's own sign-up function (the form is Fase 2).
 */
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(({ isMobile }) => isMobile, "sizes are covered inside each test");

const sql = openDatabase();
const run = randomUUID().slice(0, 8);
const SIZES = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1280, height: 900 },
] as const;

let owner: BrowserContext;
const opened: BrowserContext[] = [];
const cspViolations: string[] = [];
const cards: { id: string; token: string; consent: boolean }[] = [];
let joinCode = "";
let businessId = "";
let programId = "";

async function trackCsp(page: Page) {
  await page.exposeFunction("__reportCsp", (line: string) => cspViolations.push(line));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void (window as unknown as { __reportCsp: (line: string) => Promise<void> }).__reportCsp(
        `${event.violatedDirective} ${event.blockedURI} ${location.pathname} ${event.sample}`,
      );
    });
  });
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Navigates and waits for hydration: client forms answer only once React owns them. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function seedCustomer(branchId: string, consent: boolean) {
  const cardId = randomUUID();
  const token = randomBytes(32).toString("base64url");
  await sql`select public.enroll_customer(
    ${branchId}, ${programId}, ${randomUUID()}, 'Ana', 'Pérez', ${`f5-${randomUUID()}-${run}@example.com`},
    '1990-05-20', '2026-12-15', ${consent ? "2026-12-15" : null}, ${cardId}, ${token}, 'google',
    ${randomUUID()})`;
  cards.push({ id: cardId, token, consent });
}

test.beforeAll(async ({ browser, isMobile }) => {
  test.skip(isMobile, "sizes are covered inside each test");
  test.setTimeout(120_000);
  owner = await browser.newContext();
  opened.push(owner);
  const page = await owner.newPage();
  const account = newAccount();
  await signUpAndConfirm(page, account);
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
  await page.getByLabel("Sellos para el premio").fill("10");
  await page.getByLabel("Sucursal").selectOption({ label: "Centro" });
  await page.getByRole("button", { name: "Crear programa" }).click();
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  await page.close();

  const [program] = await sql<
    { id: string; branch_id: string; business_id: string; join_code: string }[]
  >`
    select p.id, p.branch_id, p.business_id, b.join_code from public.programs p
    join public.branches b on b.id = p.branch_id
    join public.businesses biz on biz.id = p.business_id
    -- This run's business only: other specs create the same names in parallel.
    where biz.name = ${account.business} and b.name = 'Centro' and p.name = 'Diez cafés'
      and p.status = 'active'
    order by p.created_at desc limit 1`;
  if (!program) throw new Error("program not found");
  programId = program.id;
  businessId = program.business_id;
  joinCode = program.join_code;
  await seedCustomer(program.branch_id, true);
  await seedCustomer(program.branch_id, true);
  await seedCustomer(program.branch_id, false);
});

test.afterAll(async () => {
  await Promise.all(opened.map((context) => context.close()));
  await sql.end();
});

test("a campaign counts and reaches only customers with marketing consent, once a day", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, "/panel/campanas");
  await expect(page.getByText("Todavía no enviaste campañas")).toBeVisible();

  await page.getByLabel("Mensaje").fill("2x1 en cafés este viernes");
  await expect(page.getByText("25 de 150")).toBeVisible();
  await expect(page.getByText("2x1 en cafés este viernes").first()).toBeVisible();
  await page.getByRole("button", { name: "Contar destinatarios" }).click();
  await expect(page.getByText("La reciben 2 clientes")).toBeVisible();

  await page.getByRole("button", { name: "Enviar campaña" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByText("La campaña se está enviando.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "2x1 en cafés" })).toBeVisible();

  const [campaign] = await sql<{ id: string; recipients: number }[]>`
    select id, recipients from public.campaigns where business_id = ${businessId}`;
  expect(campaign?.recipients).toBe(2);
  const [audit] = await sql<{ count: number }[]>`
    select count(*)::int as count from public.audit_log
    where business_id = ${businessId} and action = 'campaign.send'`;
  expect(audit?.count).toBe(1);

  // Same branch, same day: refused (CLAUDE.md §2.5).
  await page.getByLabel("Mensaje").fill("Otra promo");
  await page.getByRole("button", { name: "Contar destinatarios" }).click();
  await page.getByRole("button", { name: "Enviar campaña" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(
    page.getByText("Esta sucursal ya envió una campaña hoy. Probá mañana."),
  ).toBeVisible();
  await page.close();
});

test("the scanner shows the birthday benefit and redeems it once", async () => {
  const card = cards[0];
  if (!card) throw new Error("seed failed");
  await sql`insert into public.birthday_benefits
    (business_id, card_id, program_id, year, benefit_text, granted_at, expires_at)
    values (${businessId}, ${card.id}, ${programId}, 2026, 'Un café de regalo', now(),
      now() + interval '7 days')`;

  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, "/panel/escaner");
  await page.getByLabel("Código de la tarjeta").fill(card.token);
  await page.getByRole("button", { name: "Buscar tarjeta" }).click();
  await expect(page.getByText("Beneficio de cumpleaños: Un café de regalo")).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Canjear beneficio de cumpleaños" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Canjear", exact: true }).click();
  await expect(page.getByText("Beneficio de cumpleaños canjeado.")).toBeVisible();
  await expect(page.getByText("Beneficio de cumpleaños: Un café de regalo")).toBeHidden();

  const [benefit] = await sql<{ redeemed: boolean }[]>`
    select redeemed_at is not null as redeemed from public.birthday_benefits
    where card_id = ${card.id}`;
  expect(benefit?.redeemed).toBe(true);
  await page.close();
});

test("the birthday benefit is the business's, set in Ajustes → Comercio (ADR 0011)", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, "/panel/clientes");
  await page.getByRole("link", { name: "Configurar cumpleaños" }).click();
  await expect(page.getByRole("heading", { name: "Beneficio de cumpleaños" })).toBeVisible();

  await page.getByRole("switch", { name: "Dar un beneficio de cumpleaños" }).click();
  await page.getByRole("button", { name: "Guardar beneficio" }).click();
  await expect(page.getByText("Escribí el beneficio (hasta 120 caracteres).")).toBeVisible();
  await page.getByLabel("Beneficio", { exact: true }).fill("50 % off en tu cumpleaños");
  await page.getByLabel("Días para usarlo").fill("10");
  await page.getByRole("button", { name: "Guardar beneficio" }).click();
  await expect(page.getByText("El beneficio de cumpleaños se guardó.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar beneficio" })).toBeEnabled();
  await expectNoAxeViolations(page);

  const [business] = await sql<
    { birthday_enabled: boolean; birthday_text: string; birthday_valid_days: number }[]
  >`select birthday_enabled, birthday_text, birthday_valid_days from public.businesses
    where id = ${businessId}`;
  expect(business).toEqual({
    birthday_enabled: true,
    birthday_text: "50 % off en tu cumpleaños",
    birthday_valid_days: 10,
  });
  await open(page, "/panel/clientes");
  await expect(page.getByRole("link", { name: "Cumpleaños: activo" })).toBeVisible();
  await page.close();
});

test("the public pages never ask for the customer's location (CLAUDE.md §2.6)", async ({
  browser,
}) => {
  const context = await browser.newContext();
  opened.push(context);
  const page = await context.newPage();
  const scripts = new Set<string>();
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.add(response.url());
  });
  for (const path of ["/", "/en", `/unirse/${joinCode}`, "/privacidad", "/terminos"]) {
    await open(page, path);
  }
  expect(scripts.size).toBeGreaterThan(0);
  for (const url of scripts) {
    const body = await (await page.request.get(url)).text();
    expect(body, url).not.toContain("navigator.geolocation");
    expect(body, url).not.toContain("getCurrentPosition");
    expect(body, url).not.toContain("watchPosition");
  }
  await context.close();
});

for (const theme of ["light", "dark"] as const) {
  test(`Campañas, Escáner and the customer page are accessible (${theme}, 3 sizes)`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: await owner.storageState() });
    opened.push(context);
    await chooseTheme(context, theme);
    const page = await context.newPage();
    await trackCsp(page);
    const [customer] = await sql<{ customer_id: string }[]>`
      select customer_id from public.cards where id = ${cards[1]?.id ?? ""}`;
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const path of [
        "/panel/campanas",
        "/panel/escaner",
        `/panel/clientes/${customer?.customer_id ?? ""}`,
        "/en/panel/campanas",
      ]) {
        await page.goto(path);
        await expect(page.locator("h1").first()).toBeVisible();
        await expectNoAxeViolations(page);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} at ${size.name}`).toBeLessThanOrEqual(1);
      }
    }
    await context.close();
  });
}

test("no CSP violations on the Fase 5 pages", () => {
  expect(cspViolations).toEqual([]);
});
