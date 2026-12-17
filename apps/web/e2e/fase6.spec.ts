import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import { alert, logIn, newAccount, signUpAndConfirm, type TestAccount } from "./support/accounts";
import { openDatabase } from "./support/database";
import { chooseTheme } from "./support/theme";
import { totp } from "./support/totp";

/**
 * Fase 6 end to end (FASES.md): the superadmin area with 2FA, suspending and reactivating a
 * business, and retrying a failed job. Real Supabase and Upstash; Inngest's Dev Server is
 * stood in by a local stub that records the events the app sends.
 */
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(({ isMobile }) => isMobile, "the flow opens its own contexts");

const sql = openDatabase();
const owner: TestAccount = newAccount();
const admin: TestAccount = newAccount();
let ownerContext: BrowserContext;
let adminContext: BrowserContext;
let ownerPage: Page;
let adminPage: Page;
let businessId = "";
let joinCode = "";
const opened: BrowserContext[] = [];

/** Events received by the Inngest stub (port 8288, the Dev Server's). */
const sentEvents: { name: string }[] = [];
let inngestStub: Server | null = null;

function startInngestStub(): Promise<void> {
  return new Promise((resolve) => {
    const server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk: Buffer) => {
        body += chunk.toString();
      });
      request.on("end", () => {
        if (request.method === "POST" && request.url?.startsWith("/e/")) {
          const events = JSON.parse(body) as { name: string } | { name: string }[];
          sentEvents.push(...(Array.isArray(events) ? events : [events]));
        }
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify({ ids: [randomUUID()], status: 200 }));
      });
    });
    // A real Dev Server already listening is fine too: the retry works against it.
    server.once("error", () => {
      resolve();
    });
    server.listen(8288, () => {
      inngestStub = server;
      resolve();
    });
  });
}

/** A TOTP code from a time step not used yet (Supabase rejects reuse). */
async function freshCode(secret: string, used: Set<string>): Promise<string> {
  for (;;) {
    const code = totp(secret);
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => `${node.target.join(" ")} ${node.failureSummary ?? ""}`),
    })),
  ).toEqual([]);
}

test.beforeAll(async ({ browser }) => {
  await startInngestStub();
  ownerContext = await browser.newContext();
  adminContext = await browser.newContext();
  opened.push(ownerContext, adminContext);
  ownerPage = await ownerContext.newPage();
  adminPage = await adminContext.newPage();

  await signUpAndConfirm(ownerPage, owner);
  await ownerPage.goto("/panel/ajustes/sucursales/nueva");
  await ownerPage.getByLabel("Nombre", { exact: true }).fill("Centro");
  await ownerPage.getByLabel("Calle").fill("Av. Corrientes");
  await ownerPage.getByLabel("Número").fill("1234");
  await ownerPage.getByLabel("Ciudad o localidad").fill("Buenos Aires");
  await ownerPage.getByLabel("Código postal").fill("1043");
  await ownerPage.getByRole("button", { name: "Crear sucursal" }).click();
  await expect(ownerPage.getByRole("heading", { level: 1, name: "Centro" })).toBeVisible({
    timeout: 15_000,
  });
  // A draft program is enough: the sign-up link belongs to the program (ADR 0013).
  const [branch] = await sql<{ business_id: string; join_code: string }[]>`
    with branch as (
      select b.id, b.business_id from public.branches b
      join public.businesses bu on bu.id = b.business_id
      where bu.name = ${owner.business}
    )
    insert into public.programs (id, business_id, branch_id, name, stamps_required,
      reward_description, background_color, foreground_color, label_color, stamp_icon)
    select gen_random_uuid(), branch.business_id, branch.id, 'Café', 5, 'Un café',
      '#603BC2', '#FFFFFF', '#FFE08A', 'coffee'
    from branch
    returning business_id, join_code`;
  businessId = branch?.business_id ?? "";
  joinCode = branch?.join_code ?? "";

  // The superadmin: a platform_admins row (added by hand, as in production) and 2FA on.
  await signUpAndConfirm(adminPage, admin);
  await sql`insert into public.platform_admins (user_id)
    select id from auth.users where email = ${admin.email}`;
  await adminPage.goto("/panel/ajustes/cuenta");
  await adminPage.getByRole("button", { name: "Activar 2FA" }).click();
  const secret = (await adminPage.getByTestId("totp-secret").textContent())?.trim() ?? "";
  await adminPage.getByLabel("Código de 6 dígitos").fill(await freshCode(secret, new Set()));
  await adminPage.getByRole("button", { name: "Confirmar y activar" }).click();
  await expect(adminPage.getByText("Activada")).toBeVisible();
});

test.afterAll(async () => {
  for (const context of opened) await context.close();
  await new Promise<void>((resolve) => {
    if (inngestStub)
      inngestStub.close(() => {
        resolve();
      });
    else resolve();
  });
  await sql.end();
});

test("an owner cannot reach the superadmin area", async () => {
  for (const path of ["/admin", "/admin/comercios", "/admin/fallos", "/admin/actividad"]) {
    await ownerPage.goto(path);
    // No 2FA: the proxy stops it before anything is rendered.
    await expect(ownerPage).toHaveURL(new RegExp(`/seguridad\\?next=${encodeURIComponent(path)}$`));
  }
});

test("the superadmin sees the platform and its businesses, accessible in both themes", async () => {
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(adminPage, theme);
    for (const width of [390, 820, 1280]) {
      await adminPage.setViewportSize({ width, height: 900 });
      await adminPage.goto("/admin");
      await expect(
        adminPage.getByRole("heading", { level: 1, name: "Resumen de la plataforma" }),
      ).toBeVisible();
      await expectNoAxeViolations(adminPage);
      await adminPage.goto(`/admin/comercios?q=${encodeURIComponent(owner.business)}`);
      await expect(adminPage.getByRole("link", { name: owner.business })).toBeVisible();
      await expectNoAxeViolations(adminPage);
    }
  }
  await chooseTheme(adminPage, "light");
  await adminPage.setViewportSize({ width: 1280, height: 900 });
  for (const path of ["/admin/fallos", "/admin/actividad", `/admin/comercios/${businessId}`]) {
    await adminPage.goto(path);
    await expectNoAxeViolations(adminPage);
  }
});

test("suspending a business closes its panel, its login and its sign-up page", async ({
  browser,
}) => {
  await adminPage.goto(`/admin/comercios/${businessId}`);
  await adminPage.getByRole("button", { name: "Suspender comercio" }).click();
  await adminPage.getByLabel("Motivo").fill("Prueba e2e de suspensión");
  const confirm = adminPage.getByRole("button", { name: "Suspender", exact: true });
  await expect(confirm).toBeEnabled();
  await expect(confirm).toHaveCSS("opacity", "1");
  await expectNoAxeViolations(adminPage);
  await confirm.click();
  await expect(adminPage.getByText("Comercio suspendido.")).toBeVisible();
  await expect(adminPage.getByRole("button", { name: "Reactivar comercio" })).toBeVisible();

  const [audit] = await sql<{ actor_kind: string; after: { reason: string } }[]>`
    select actor_kind, after from public.audit_log
    where business_id = ${businessId} and action = 'platform.set-business-status'
    order by id desc limit 1`;
  expect(audit).toMatchObject({
    actor_kind: "platform_admin",
    after: { reason: "Prueba e2e de suspensión" },
  });

  // An owner already signed in is sent away from the scanner and the rest of the panel.
  await ownerPage.goto("/panel/escaner");
  await expect(ownerPage).toHaveURL(/\/suspendido$/);
  await expect(ownerPage.getByRole("heading", { level: 1 })).toHaveText("Cuenta suspendida");
  await expectNoAxeViolations(ownerPage);
  await ownerPage.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(ownerPage).toHaveURL(/\/login$/);

  // A new login is refused with an explanation.
  await logIn(ownerPage, owner.email, owner.password);
  await expect(alert(ownerPage, "Tu cuenta está suspendida")).toBeVisible();
  await ownerPage.goto("/panel");
  await expect(ownerPage).toHaveURL(/\/login\?next=%2Fpanel$/);

  // Customers see a neutral message, with no form.
  const visitor = await browser.newContext();
  opened.push(visitor);
  const join = await visitor.newPage();
  await join.goto(`/unirse/${joinCode}`);
  await expect(join.getByRole("status")).toHaveText(/no está disponible por ahora/);
  await expect(join.getByRole("button", { name: "Obtener mi tarjeta" })).toHaveCount(0);
});

test("reactivating gives the owner the panel back", async () => {
  await adminPage.goto(`/admin/comercios/${businessId}`);
  await adminPage.getByRole("button", { name: "Reactivar comercio" }).click();
  await adminPage.getByLabel("Motivo").fill("Prueba e2e terminada");
  await adminPage.getByRole("button", { name: "Reactivar", exact: true }).click();
  await expect(adminPage.getByText("Comercio reactivado.")).toBeVisible();

  await logIn(ownerPage, owner.email, owner.password);
  await expect(ownerPage).toHaveURL(/\/panel$/);
  await expect(ownerPage.getByRole("heading", { level: 1 })).toHaveText(`Hola, ${owner.business}`);
});

test("the superadmin retries a failed job once", async () => {
  const campaignId = randomUUID();
  const failureError = `Google Wallet 503 (${campaignId.slice(0, 8)})`;
  const [failure] = await sql<{ id: string }[]>`
    insert into public.job_failures (business_id, job, payload, error, attempts)
    values (${businessId}, 'campaign/deliver',
      ${sql.json({ campaignId, businessId })}, ${failureError}, 5)
    returning id`;
  await sql`insert into public.job_failures (business_id, job, payload, error, attempts)
    values (${businessId}, 'system/ping', null, 'timeout', 5)`;

  await adminPage.goto("/admin/fallos");
  await expect(
    adminPage.getByText("Esta tarea no se puede reintentar desde acá.").first(),
  ).toBeVisible();
  const retry = adminPage.getByRole("button", {
    name: `Reintentar Envío de una campaña ${owner.business}`,
  });
  await retry.click();
  // Resolved: the page refreshes and the failure leaves the open list (with its button).
  await expect(retry).toHaveCount(0);

  await expect
    .poll(async () => {
      const [row] = await sql<{ resolved_at: Date | null }[]>`
        select resolved_at from public.job_failures where id = ${failure?.id ?? 0}`;
      return row?.resolved_at ?? null;
    })
    .not.toBeNull();
  if (inngestStub) expect(sentEvents.map((event) => event.name)).toContain("campaign/deliver");

  await adminPage.goto("/admin/fallos?resueltos=1");
  await expect(adminPage.getByText(failureError)).toBeVisible();
});
