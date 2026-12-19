import { expect, test } from "@playwright/test";
import { alert, newAccount, signUpAndConfirm } from "./support/accounts";
import { openDatabase } from "./support/database";

/**
 * authedAction end to end (FASES.md Fase 0, criterion 6): the business settings action
 * fails without a session and leaves the row untouched; with a session it changes the row and
 * writes the audit entry (before/after, IP, user agent) in the same transaction.
 */
test.describe("authedAction: business settings", () => {
  test.skip(({ isMobile }) => isMobile, "auth flows run on the desktop project only");

  const sql = openDatabase();
  test.afterAll(async () => {
    await sql.end();
  });

  async function businessOf(email: string) {
    const rows = await sql<{ id: string; name: string }[]>`
      select b.id, b.name
      from public.businesses b
      join public.business_members m on m.business_id = b.id
      join auth.users u on u.id = m.user_id
      where u.email = ${email}`;
    const row = rows[0];
    if (!row) throw new Error("business not found");
    return row;
  }

  async function settingsAudits(businessId: string) {
    return sql<{ before: unknown; after: unknown; ip: string | null; user_agent: string | null }[]>`
      select before, after, host(ip) as ip, user_agent
      from public.audit_log
      where business_id = ${businessId} and action = 'business.update-settings'`;
  }

  test("without a session: generic error, no change and no audit entry", async ({ page }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.goto("/panel/ajustes/comercio");

    // The session disappears (expired, logged out in another tab) before submitting.
    await page.context().clearCookies();
    await page.getByLabel("Nombre del comercio").fill("Nombre sin sesión");
    await page.getByRole("button", { name: "Guardar datos del comercio" }).click();
    await expect(alert(page, "Tu sesión venció")).toBeVisible();

    const business = await businessOf(account.email);
    expect(business.name).toBe(account.business);
    expect(await settingsAudits(business.id)).toEqual([]);
  });

  test("with a session: the change and its audit entry are saved together", async ({ page }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.getByRole("link", { name: /^Comercio/ }).click();

    const newName = `${account.business} renombrado`;
    await page.getByLabel("Nombre del comercio").fill(newName);
    await page.getByRole("button", { name: "Guardar datos del comercio" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Los cambios se guardaron" }),
    ).toBeVisible();
    // The sidebar shows the new name after the refresh.
    await expect(
      page.getByRole("complementary").getByRole("link", { name: newName }),
    ).toBeVisible();

    const business = await businessOf(account.email);
    expect(business.name).toBe(newName);
    const audits = await settingsAudits(business.id);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.before).toMatchObject({ name: account.business });
    expect(audits[0]?.after).toMatchObject({ name: newName });
    expect(audits[0]?.ip).toBeTruthy();
    expect(audits[0]?.user_agent).toContain("Chrome");
  });

  test("invalid input is stopped by the domain schema before anything is sent", async ({
    page,
  }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.goto("/panel/ajustes/comercio");
    await page.getByLabel("Nombre del comercio").fill("x");
    await page.getByRole("button", { name: "Guardar datos del comercio" }).click();
    await expect(page.getByText("Escribí un nombre de entre 2 y 80 caracteres.")).toBeVisible();

    const business = await businessOf(account.email);
    expect(business.name).toBe(account.business);
    expect(await settingsAudits(business.id)).toEqual([]);
  });
});
