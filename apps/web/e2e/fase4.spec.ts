import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { newAccount, signUpAndConfirm } from "./support/accounts";
import { openDatabase } from "./support/database";
import { chooseTheme } from "./support/theme";
import { choose } from "./support/choose";
import { rewardField } from "./support/program-form";

/**
 * Fase 4 end to end (FASES.md): Resumen with known numbers, Analíticas, the customers table
 * (tags, filters, CSV with neutralized formulas), a customer's data export and erasure on
 * request (data gone, pass voided, totals kept), all audited, accessible at three sizes and in
 * both themes, without CSP violations. Customers are seeded through the database's own sign-up
 * function (the public form is covered in Fase 2).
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
let stranger: BrowserContext;
const opened: BrowserContext[] = [];
const cspViolations: string[] = [];
const customers: { id: string; email: string; cardId: string }[] = [];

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

async function seedCustomer(
  branchId: string,
  programId: string,
  person: { first: string; last: string; email: string; consent: boolean },
) {
  const customerId = randomUUID();
  const cardId = randomUUID();
  await sql`select public.enroll_customer(
    ${branchId}, ${programId}, ${customerId}, ${person.first}, ${person.last}, ${person.email},
    '1990-05-20', '2026-12-15', ${person.consent ? "2026-12-15" : null}, ${cardId},
    ${randomBytes(32).toString("base64url")}, 'google', ${randomUUID()})`;
  customers.push({ id: customerId, email: person.email, cardId });
  return { customerId, cardId };
}

test.beforeAll(async ({ browser, isMobile }) => {
  test.skip(isMobile, "sizes are covered inside each test");
  test.setTimeout(120_000);
  owner = await browser.newContext();
  opened.push(owner);
  const page = await owner.newPage();
  await signUpAndConfirm(page, newAccount());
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
  // This run's branch: specs run in parallel and another one also has a "Centro".
  const branchId = page.url().split("/").at(-1)?.split("?")[0] ?? "";
  await page.goto("/panel/programas/nuevo?editor=completo");
  await page.getByLabel("Nombre del programa").fill("Diez cafés");
  await rewardField(page).fill("Un café gratis");
  await page.getByLabel("Sellos para el premio").fill("10");
  await choose(page, page.getByLabel("Sucursal"), "Centro");
  await page.getByRole("button", { name: "Crear programa" }).click();
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  await page.close();

  const [program] = await sql<{ id: string; branch_id: string; business_id: string }[]>`
    select p.id, p.branch_id, p.business_id from public.programs p
    join public.branches b on b.id = p.branch_id
    where b.id = ${branchId} and p.status = 'active'`;
  if (!program) throw new Error("program not found");
  await seedCustomer(program.branch_id, program.id, {
    first: "Ana",
    last: "Pérez",
    email: `ana-${run}@example.com`,
    consent: true,
  });
  await seedCustomer(program.branch_id, program.id, {
    first: '=HYPERLINK("http://evil.example")',
    last: "Formula",
    email: `formula-${run}@example.com`,
    consent: true,
  });
  await seedCustomer(program.branch_id, program.id, {
    first: "Bruno",
    last: "Sin Consentimiento",
    email: `bruno-${run}@example.com`,
    consent: false,
  });
  // One stamp for Ana, recorded as the scanner does (the database sets the date).
  const ana = customers[0];
  if (!ana) throw new Error("seed failed");
  await sql`insert into public.stamp_events (id, business_id, card_id, cycle, delta, kind, idempotency_key)
    values (${randomUUID()}, ${program.business_id}, ${ana.cardId}, 1, 1, 'scan', ${randomUUID()})`;
  await sql`update public.cards set stamps = 1 where id = ${ana.cardId}`;

  stranger = await browser.newContext();
  opened.push(stranger);
  await signUpAndConfirm(await stranger.newPage(), newAccount());
});

test.afterAll(async () => {
  await Promise.all(opened.map((context) => context.close()));
  await sql.end();
});

/** Navigates and waits for hydration: client forms answer only once React owns them. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

function stat(page: Page, label: string) {
  return page
    .locator("dl > div")
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator("dd")
    .first();
}

test("Resumen shows the seeded numbers, by period and branch", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await page.goto("/panel");
  await expect(stat(page, "Clientes totales")).toHaveText("3");
  await expect(stat(page, "Clientes nuevos")).toHaveText("3");
  await expect(stat(page, "Tarjetas instaladas")).toHaveText("3");
  await expect(stat(page, "Sellos dados")).toHaveText("1");
  await expect(stat(page, "Premios canjeados")).toHaveText("0");
  await expect(stat(page, "Clientes activos")).toHaveText("1");
  await expect(stat(page, "Tasa de regreso")).toHaveText("0 %");

  // Each choice applies itself (no "Ver" button).
  await choose(page, page.getByLabel("Período", { exact: true }), "Últimos 7 días");
  await expect(page).toHaveURL(/periodo=7d/);
  // With a single branch there is nothing to pick: the branch list stays out of the way.
  await expect(
    page.getByRole("group", { name: "Período y sucursal" }).getByRole("combobox"),
  ).toHaveCount(1);
  await expect(stat(page, "Clientes totales")).toHaveText("3");
  await page.close();
});

test("Analíticas: three numbers that change the chart, and the busiest day and hour", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await page.goto("/panel/analiticas");
  await page.waitForLoadState("networkidle");
  const stamps = page.getByRole("button", { name: /Sellos dados/ });
  await expect(stamps).toHaveAttribute("aria-pressed", "true");
  await expect(stamps).toContainText("1");
  await expect(page.getByRole("heading", { name: /Tu mejor día/ })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Sellos dados" })).toHaveAttribute(
    "aria-valuetext",
    /: 1 sello$/,
  );

  await page.getByRole("button", { name: /Clientes nuevos/ }).click();
  const signups = page.getByRole("slider", { name: "Clientes nuevos" });
  await expect(signups).toHaveAttribute("aria-valuetext", /: 3 clientes nuevos$/);
  // The arrow keys read any other day, in the title too.
  await signups.press("ArrowLeft");
  await expect(page.getByRole("heading", { name: /0 clientes nuevos/ })).toBeVisible();
  await page.getByRole("button", { name: /Premios canjeados/ }).click();
  await expect(page.getByRole("heading", { name: "Nada por acá todavía" })).toBeVisible();

  await expect(page.getByRole("heading", { name: /Tu día más movido/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Tu hora más movida/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Clientes que vuelven 0 de 1/ })).toBeVisible();
  await page.close();
});

test("tags: create one, tag a customer, filter the table by tag and consent", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, "/panel/ajustes/etiquetas");
  await page.getByLabel("Nombre de la etiqueta").fill("VIP");
  await page.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.getByRole("list", { name: "Tus etiquetas" }).getByText("VIP")).toBeVisible();
  await page.getByLabel("Nombre de la etiqueta").fill("vip");
  await page.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.getByText("Ya tenés una etiqueta con ese nombre.")).toBeVisible();

  await open(page, `/panel/clientes/${customers[0]?.id ?? ""}`);
  await page.getByRole("checkbox", { name: "VIP" }).check();
  await expect(page.getByText("Etiquetas actualizadas.")).toBeVisible();

  await page.goto("/panel/clientes");
  // A filter applies on its own, without reloading the page.
  await choose(page, page.getByLabel("Etiqueta", { exact: true }), "VIP");
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Ana Pérez");

  await page.goto("/panel/clientes?consent=no");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Bruno Sin Consentimiento");
  await page.close();
});

test("CSV export: own customers only, formulas neutralized, audited", async () => {
  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, "/panel/clientes");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar CSV" }).click(),
  ]);
  const csv = await readFile(await download.path(), "utf8");
  expect(csv.startsWith("﻿first_name,")).toBe(true);
  expect(csv).toContain(`ana-${run}@example.com`);
  expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
  expect(csv.split("\r\n").filter((line) => line.length > 0)).toHaveLength(4);
  await expect(page.getByText("Se descargó un CSV con 3 clientes.")).toBeVisible();
  await page.close();
});

test("another business cannot open a customer page", async () => {
  const page = await stranger.newPage();
  // The page streams, so the status is 200: what matters is that nothing of the customer shows.
  await page.goto(`/panel/clientes/${customers[0]?.id ?? ""}`);
  await expect(page.getByRole("heading", { name: "No encontramos lo que buscás" })).toBeVisible();
  await expect(page.getByText(`ana-${run}@example.com`)).toHaveCount(0);
  await page.close();
});

test("a customer's data export and erasure: data gone, pass voided, totals kept", async () => {
  const target = customers[2];
  if (!target) throw new Error("seed failed");
  const page = await owner.newPage();
  await trackCsp(page);
  await open(page, `/panel/clientes/${target.id}`);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Descargar sus datos (JSON)" }).click(),
  ]);
  const data = JSON.parse(await readFile(await download.path(), "utf8")) as {
    customer: { email: string };
    cards: unknown[];
  };
  expect(data.customer.email).toBe(target.email);
  expect(data.cards).toHaveLength(1);

  await page.getByRole("button", { name: "Borrar cliente" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, borrar" }).click();
  await expect(page).toHaveURL(/\/panel\/clientes\?borrado=1$/);
  await expect(page.getByText("El cliente fue borrado")).toBeVisible();

  const [row] = await sql<
    {
      first_name: string | null;
      email: string | null;
      erased_at: Date | null;
      status: string;
      events: number;
    }[]
  >`select u.first_name, u.email, u.erased_at, c.status,
      (select count(*)::int from public.outbox_events o
        where o.type = 'CustomerErased' and o.payload->>'customerId' = ${target.id}) as events
    from public.customers u join public.cards c on c.customer_id = u.id where u.id = ${target.id}`;
  expect(row).toMatchObject({ first_name: null, email: null, status: "voided", events: 1 });
  expect(row?.erased_at).not.toBeNull();

  await page.goto(`/panel/clientes/${target.id}`);
  await expect(page.getByRole("heading", { name: "No encontramos lo que buscás" })).toBeVisible();
  await page.goto("/panel");
  await expect(stat(page, "Clientes totales")).toHaveText("3");
  await expect(stat(page, "Tarjetas instaladas")).toHaveText("2");

  await page.goto("/panel/ajustes/actividad?entidad=customer");
  await expect(page.getByText("Cliente borrado a pedido")).toBeVisible();
  await expect(page.getByText("Exportación de clientes (CSV)")).toBeVisible();
  await expect(page.getByText("Exportación de los datos de un cliente")).toBeVisible();
  // The audit log keeps what changed, never the erased person's data.
  const [audit] = await sql<{ leaked: number }[]>`
    select count(*)::int as leaked from public.audit_log
    where before::text like ${`%${target.email}%`} or after::text like ${`%${target.email}%`}`;
  expect(audit?.leaked).toBe(0);
  await page.close();
});

for (const theme of ["light", "dark"] as const) {
  test(`Resumen, Analíticas, Clientes and Etiquetas are accessible (${theme}, 3 sizes)`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: await owner.storageState() });
    opened.push(context);
    await chooseTheme(context, theme);
    const page = await context.newPage();
    await trackCsp(page);
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const path of [
        "/panel",
        "/panel/analiticas",
        "/panel/clientes",
        `/panel/clientes/${customers[0]?.id ?? ""}`,
        "/panel/ajustes/etiquetas",
        "/en/panel",
      ]) {
        await page.goto(path);
        await expect(page.locator("h1").first()).toBeVisible();
        await expectNoAxeViolations(page);
        // Nothing wider than the screen.
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} at ${size.name}`).toBeLessThanOrEqual(1);
      }
    }
    await context.close();
  });
}

test("no CSP violations on the Fase 4 pages", () => {
  expect(cspViolations).toEqual([]);
});
