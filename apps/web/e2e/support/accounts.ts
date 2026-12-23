import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { waitForAuthLink } from "./mailpit";
import { choose } from "./choose";
import { approveBusiness } from "./database";
import { ownClientIp } from "./client-ip";

/** Random per call: no credentials in the repo, and it meets the policy (upper, lower, digits). */
export function newPassword(): string {
  return `E2e-${randomUUID()}-Aa1`;
}

export interface TestAccount {
  readonly email: string;
  readonly business: string;
  readonly password: string;
}

export function newAccount(): TestAccount {
  const id = randomUUID().slice(0, 8);
  return { email: `owner-${id}@fidelly.test`, business: `Café e2e ${id}`, password: newPassword() };
}

/** Real sign-up: form → confirmation email in Mailpit → link → business
 * created (pending) → activated → panel. */
export async function signUpAndConfirm(page: Page, account: TestAccount): Promise<void> {
  // Each new owner looks like their own visitor: the suite signs up more accounts than the
  // per-IP limit of sign-ups and confirmation links allows from one address in 10 minutes.
  await page.setExtraHTTPHeaders(ownClientIp());
  await page.goto("/registro");
  await page.getByLabel("Nombre del comercio").fill(account.business);
  await choose(page, page.getByLabel("Rubro"), "Cafetería");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Contraseña").fill(account.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toContainText("Revisá tu email");

  const link = await waitForAuthLink(page.request, account.email);
  await page.goto(link);
  await expect(page).toHaveURL(/\/pendiente$/);
  await approveBusiness(account.email);
  await page.goto("/panel");
  await expect(page).toHaveURL(/\/panel$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Hola, ${account.business}`);
}

export async function logIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

/** Our form alerts; Next.js also renders an empty role="alert" route announcer. */
export function alert(page: Page, text: string) {
  return page.getByRole("alert").filter({ hasText: text });
}

/** Signs out from the panel's account menu (sidebar on desktop, header on phones). */
export async function signOutFromPanel(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Tu cuenta" }).filter({ visible: true }).click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
}
