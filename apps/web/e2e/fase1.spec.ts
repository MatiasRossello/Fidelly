import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { alert, newAccount, signUpAndConfirm } from "./support/accounts";
import { openDatabase } from "./support/database";
import { chooseTheme } from "./support/theme";
import { violetPng } from "./support/png";
import { choose } from "./support/choose";
import { rewardField } from "./support/program-form";

/**
 * Fase 1 end to end (FASES.md): the owner leaves the business ready to operate. Branch with a
 * closed day and split hours (overlap rejected), map pin confirmed with the keyboard, real
 * logo upload, program with live preview, one active program per branch,
 * duplicate and archive, and every change in the activity log with before and after.
 * One real account, steps in order.
 */
// Long real flows (several server round trips each): more than the default 30 s.
test.describe.configure({ mode: "serial", timeout: 120_000 });
// The flow runs on desktop; on phone, panel.spec.ts runs axe on the new list and form pages.
test.skip(({ isMobile }) => isMobile, "the full flow runs on the desktop project");

const sql = openDatabase();
const account = newAccount();
let context: BrowserContext;
let page: Page;
let businessId = "";

test.beforeAll(async ({ browser }) => {
  // AxeBuilder needs a page from an explicit context.
  context = await browser.newContext();
  page = await context.newPage();
  await signUpAndConfirm(page, account);
  const rows = await sql<{ id: string }[]>`
    select m.business_id as id from public.business_members m
    join auth.users u on u.id = m.user_id where u.email = ${account.email}`;
  businessId = rows[0]?.id ?? "";
});

test.afterAll(async () => {
  await context.close();
  await sql.end();
});

async function expectNoAxeViolations() {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** Every CSP violation the browser reports (securitypolicyviolation), from page load on. */
async function trackCspViolations() {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __cspViolations: seen });
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push(`${event.violatedDirective} ${event.sourceFile}:${String(event.lineNumber)}`);
    });
  });
}

async function cspViolations(): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
  );
}

/** Opens the custom colours of the program editor, unless they already are. */
async function openCustomColors() {
  const custom = page.getByRole("button", { name: "Personalizado" });
  if ((await custom.getAttribute("aria-expanded")) !== "true") await custom.click();
}

function status(text: string | RegExp) {
  return page.getByRole("status").filter({ hasText: text });
}

test("business settings: brand, contact and a real logo upload", async () => {
  await page.goto("/panel/ajustes/comercio");
  await page.getByLabel("Teléfono").fill("+54 11 4444-5555");
  await page.getByLabel("Sitio web").fill("http://inseguro.example");
  await page.getByRole("button", { name: "Guardar datos del comercio" }).click();
  await expect(page.getByText("Escribí una dirección que empiece con https://")).toBeVisible();

  await page.getByLabel("Sitio web").fill("https://fidelly.example");
  await page.getByLabel("Color principal").fill("#603BC2");
  await page.getByRole("button", { name: "Guardar datos del comercio" }).click();
  await expect(status("Los cambios se guardaron")).toBeVisible();

  await page.getByLabel("Logo del comercio").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: violetPng(64, 64),
  });
  const logo = page.getByRole("img", { name: "Logo del comercio actual" });
  await expect(logo).toBeVisible();
  const src = await logo.getAttribute("src");
  expect(src).toBeTruthy();
  const response = await page.request.get(src ?? "");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");

  const [row] = await sql<{ logo_path: string | null; contact_phone: string | null }[]>`
    select logo_path, contact_phone from public.businesses where id = ${businessId}`;
  expect(row?.logo_path).toMatch(new RegExp(`^${businessId}/logo-[0-9a-f-]+\\.png$`));
  expect(row?.contact_phone).toBe("+54 11 4444-5555");
});

test("branch: closed day, split hours and overlap rejected", async () => {
  await page.goto("/panel/ajustes");
  await page.getByRole("link", { name: /^Sucursales/ }).click();
  await expect(page.getByRole("heading", { name: "Todavía no tenés sucursales" })).toBeVisible();
  await page.getByRole("link", { name: "Nueva sucursal" }).click();

  // Neither province nor time zone are asked: new branches are in Mendoza (SERVICE_REGION).
  await expect(page.getByLabel("Provincia")).toHaveCount(0);
  await expect(page.getByLabel("Zona horaria")).toHaveCount(0);
  await page.getByLabel("Nombre", { exact: true }).fill("Palermo");
  await page.getByLabel("Calle").fill("Av. San Martín");
  await page.getByLabel("Número").fill("1200");
  await page.getByLabel("Ciudad o localidad").fill("Mendoza");
  await page.getByLabel("Código postal").fill("5500");

  // Monday: add a second range that overlaps the first one.
  const addMonday = page.getByRole("button", { name: "Agregar rango al Lunes" });
  await expect(addMonday).toHaveText("Agregar rango");
  await addMonday.click();
  const mondaySecond = page.getByRole("group", { name: "Lunes, rango 2" });
  await mondaySecond.getByLabel("Abre").fill("17:00");
  await page.getByRole("button", { name: "Crear sucursal" }).click();
  await expect(page.getByText("Los rangos de este día se superponen.")).toBeVisible();

  // Split schedule: 09–13 and 17–21.
  const mondayFirst = page.getByRole("group", { name: "Lunes, rango 1" });
  await mondayFirst.getByLabel("Cierra").fill("13:00");
  await mondaySecond.getByLabel("Cierra").fill("21:00");
  // Saturday opens; Sunday stays closed.
  await page.getByRole("switch", { name: "Sábado: abierto" }).click();
  await expect(page.getByRole("switch", { name: "Domingo: abierto" })).not.toBeChecked();
  await page.getByRole("button", { name: "Crear sucursal" }).click();

  await expect(status("La sucursal se creó")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Palermo" })).toBeVisible();
  // The nearby notice is optional and off: the map shows the address, no pin is asked for.
  await expect(page.getByRole("switch", { name: "Aviso de cercanía" })).not.toBeChecked();
  await expect(page.getByText("Ubicación sin confirmar")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Confirmar ubicación" })).toHaveCount(0);
  const [created] = await sql<{ province: string; timezone: string }[]>`
    select province, timezone from public.branches where business_id = ${businessId}`;
  expect(created).toEqual({ province: "mendoza", timezone: "America/Argentina/Mendoza" });

  const hours = await sql<{ weekday: number; opens_minute: number; closes_minute: number }[]>`
    select h.weekday, h.opens_minute, h.closes_minute from public.branch_hours h
    join public.branches b on b.id = h.branch_id
    where b.business_id = ${businessId} order by weekday, opens_minute`;
  const monday = hours.filter((range) => range.weekday === 1); // ISO weekday: 1 = Monday
  expect(monday.map((range) => [range.opens_minute, range.closes_minute])).toEqual([
    [9 * 60, 13 * 60],
    [17 * 60, 21 * 60],
  ]);
  expect(hours.some((range) => range.weekday === 6)).toBe(true);
  expect(hours.some((range) => range.weekday === 7)).toBe(false);
});

test("map: the owner places the pin, confirms it and it stays fixed; no CSP violations", async () => {
  await trackCspViolations();
  await page.reload();
  await page.getByRole("switch", { name: "Aviso de cercanía" }).click();
  await expect(page.getByText("Ubicación sin confirmar")).toBeVisible();
  // The browser looks the address up in Georef (ADR 0006). Georef sometimes refuses shared CI
  // addresses: then the owner is told to place the pin by hand. Either way, no CSP violation.
  await expect(
    page.getByText(/Encontramos la dirección|No pudimos buscar la dirección/),
  ).toBeVisible({ timeout: 20_000 });
  const canvas = page.locator(".maplibregl-canvas");
  await expect(canvas).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Latitud")).toHaveCount(0);

  // A click puts the pin (the alternative to dragging), away from the pin the lookup placed.
  await canvas.click({ position: { x: 60, y: 60 } });
  await page.getByRole("button", { name: "Confirmar ubicación" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Ubicación confirmada", { exact: true })).toBeVisible();
  await expect(page.getByText("El pin quedó fijo.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(status("Los cambios se guardaron.")).toBeVisible();
  expect(await cspViolations()).toEqual([]);

  const [branch] = await sql<{ latitude: number; longitude: number }[]>`
    select latitude, longitude from public.branches where business_id = ${businessId}`;
  // Around Mendoza city, where the map opens.
  expect(branch?.latitude).toBeGreaterThan(-33.5);
  expect(branch?.latitude).toBeLessThan(-32.3);
  expect(branch?.longitude).toBeGreaterThan(-69.5);
  expect(branch?.longitude).toBeLessThan(-68.2);

  // The branch list shows it on the overview map.
  await page.goto("/panel/ajustes/sucursales");
  await expect(page.getByRole("heading", { name: "Tus sucursales en el mapa" })).toBeVisible();
  await expect(page.locator(".maplibregl-marker")).toHaveCount(1, { timeout: 20_000 });
});

test("program: live preview, partial rewards, activate, duplicate, archive", async () => {
  await page.goto("/panel/programas");
  await page.getByRole("link", { name: "Nuevo programa" }).click();
  // "Nuevo programa" opens the step-by-step wizard; the full editor is a link away.
  await expect(page.getByRole("dialog", { name: /¿Qué gana tu cliente/ })).toBeVisible();
  await page.getByRole("link", { name: "Prefiero el editor completo" }).click();

  await page.getByLabel("Nombre del programa").fill("Café de la casa");
  await rewardField(page).fill("Un café gratis");
  const iphone = page.getByTestId("preview-iphone");
  // The reward is typed right on the card; the program name is not on its front (as in Wallet).
  await expect(iphone.getByLabel("Premio", { exact: true })).toHaveValue("Un café gratis");
  await expect(iphone).not.toContainText("Café de la casa");
  // One preview only, iPhone style, without a caption naming the style.
  await expect(page.getByTestId("preview-android")).toHaveCount(0);
  await expect(page.getByText("Estilo iPhone")).toHaveCount(0);

  // Ready-made colour sets; "Personalizado" opens the three colours one by one.
  await openCustomColors();
  await page.getByLabel("Color del texto").fill("#FFE08A");
  await page.getByLabel("Color de fondo").fill("#241D32");

  // What is rarely changed lives in the "Opciones" tab, one sheet per row.
  await page.getByRole("tab", { name: "Opciones" }).click();
  await page.getByRole("button", { name: /Aviso de cercanía/ }).click();
  await page.getByRole("switch", { name: "Avisar cuando el cliente pase cerca" }).click();
  await page.getByLabel("Texto del aviso").fill("¡Pasá por tu café!");
  await page.getByRole("button", { name: "Listo" }).click();
  await expect(page.getByRole("button", { name: /Aviso de cercanía/ })).toContainText(
    "¡Pasá por tu café!",
  );
  await page.getByRole("tab", { name: "Tarjeta" }).click();
  // Every icon is in view; the radio is visually hidden, people click its icon (the label).
  const coffee = page.getByRole("radio", { name: "Café" });
  await page.locator("label").filter({ has: coffee }).click();
  await expect(coffee).toBeChecked();

  // A partial reward picked on the preview: stamp 5 gets 10 % off (ADR 0011).
  await iphone.getByRole("button", { name: "Sello 5: agregar un premio parcial" }).click();
  const milestone = page.getByRole("dialog", { name: "Premio en el sello 5" });
  await milestone.getByLabel("Premio", { exact: true }).fill("10 % off");
  await milestone.getByRole("button", { name: "Guardar premio" }).click();
  await expect(milestone).toBeHidden();
  await expect(page.getByRole("listitem").filter({ hasText: "Sello 5" })).toContainText("10 % off");
  await expect(
    iphone.getByRole("button", { name: "Sello 5: 10 % off. Editar premio parcial" }),
  ).toBeVisible();
  await expect(page.getByTestId("preview-next-reward")).toContainText("10 % off");

  // Generic terms come filled in; their row opens the text to change it.
  await page.getByRole("tab", { name: "Opciones" }).click();
  await page.getByRole("button", { name: /Términos y condiciones/ }).click();
  await expect(page.getByRole("textbox", { name: "Términos y condiciones" })).toHaveValue(
    /Válido solo en esta sucursal/,
  );
  await page.getByRole("button", { name: "Listo" }).click();
  await page.getByRole("button", { name: "Crear programa" }).click();

  await expect(status("El programa se creó como borrador")).toBeVisible();
  // The editor (switches, live preview with inline colours) loads without CSP violations.
  await page.reload();
  await expect(page.getByTestId("preview-iphone")).toBeVisible();
  expect(await cspViolations()).toEqual([]);
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  await expectNoAxeViolations();

  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible({ timeout: 15_000 });
  // Once active, the page opens on the QR to share.
  await expect(page.getByRole("tab", { name: "Compartir", selected: true })).toBeVisible();

  // A design change on an active program queues the pass update (outbox, same transaction).
  await page.getByRole("tab", { name: "Tarjeta" }).click();
  await openCustomColors();
  await page.getByLabel("Color de fondo").fill("#603BC2");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(status("Los cambios se guardaron")).toBeVisible();

  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: "Duplicar" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Café de la casa (copia)" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, activar" }).click();
  await expect(alert(page, "Esta sucursal ya tiene un programa activo")).toBeVisible();

  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: "Archivar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sí, archivar" }).click();
  await expect(status("Este programa está archivado")).toBeVisible();

  const programs = await sql<
    { name: string; status: string; milestones: { stamp: number; reward: string }[] }[]
  >`
    select name, status, milestones from public.programs
    where business_id = ${businessId} order by created_at`;
  expect(programs[0]?.milestones).toEqual([{ stamp: 5, reward: "10 % off" }]);
  expect(programs.map((program) => [program.name, program.status])).toEqual([
    ["Café de la casa", "active"],
    ["Café de la casa (copia)", "archived"],
  ]);
  const outbox = await sql<{ count: number }[]>`
    select count(*)::int as count from public.outbox_events
    where business_id = ${businessId} and type = 'ProgramDesignChanged'`;
  expect(outbox[0]?.count).toBe(1);
});

test("activity log: every change with before and after, filtered by entity", async () => {
  await page.goto("/panel/ajustes/actividad");
  const log = page.getByRole("list").filter({ hasText: "Alta de sucursal" });
  for (const action of [
    "Programa archivado",
    "Programa duplicado",
    "Programa activado",
    "Alta de programa",
    "Cambio en una sucursal",
    "Alta de sucursal",
    "Cambio del logo del comercio",
    "Cambio en los datos del comercio",
  ]) {
    await expect(log.getByText(action, { exact: true }).first()).toBeVisible();
  }
  const location = log.getByRole("listitem").filter({ hasText: "Cambio en una sucursal" });
  await location.getByText(/Ver \d+ cambios?/).click();
  await expect(location.getByRole("rowheader", { name: "location.latitude" })).toBeVisible();
  await expectNoAxeViolations();

  // The filter applies on its own, without reloading the page.
  await choose(page, page.getByLabel("Qué cambió"), "Programas");
  await expect(page).toHaveURL(/entidad=program/);
  await expect(page.getByText("Alta de programa", { exact: true })).toBeVisible();
  await expect(page.getByText("Alta de sucursal", { exact: true })).toBeHidden();
});

test("accessibility of the new screens: light and dark, Spanish and English", async () => {
  const [branch] = await sql<{ id: string }[]>`
    select id from public.branches where business_id = ${businessId}`;
  const [program] = await sql<{ id: string }[]>`
    select id from public.programs where business_id = ${businessId} and status = 'active'`;
  const paths = [
    "/panel/ajustes/sucursales",
    "/panel/ajustes/sucursales/nueva",
    `/panel/ajustes/sucursales/${branch?.id ?? ""}`,
    "/panel/programas",
    "/panel/programas/nuevo",
    "/panel/programas/nuevo?editor=completo",
    `/panel/programas/${program?.id ?? ""}`,
    "/panel/ajustes/actividad",
  ];
  for (const locale of ["es", "en"] as const) {
    for (const theme of ["light", "dark"] as const) {
      await chooseTheme(page, theme);
      for (const path of paths) {
        await page.goto(locale === "es" ? path : `/en${path}`);
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expectNoAxeViolations();
      }
    }
  }
});
