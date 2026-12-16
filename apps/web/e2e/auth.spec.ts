import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { alert, logIn, newAccount, newPassword, signUpAndConfirm } from "./support/accounts";
import { countEmailsTo, waitForAuthLink } from "./support/mailpit";
import { chooseTheme } from "./support/theme";
import { totp } from "./support/totp";

/**
 * Real authentication flows against the local Supabase stack (Auth + Mailpit) and the real
 * Upstash rate limiter (FASES.md Fase 0, criterion 4). Each test uses its own new account.
 */

/** A TOTP code from a time step not used yet in this test (Supabase rejects reuse). */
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

test.describe("authentication", () => {
  // Auth flows hit shared rate limits per IP: run them once, on the desktop project.
  test.skip(({ isMobile }) => isMobile, "auth flows run on the desktop project only");

  test("sign-up → email → business → 2FA → login with TOTP", async ({ page }) => {
    test.setTimeout(120_000);
    const account = newAccount();
    await signUpAndConfirm(page, account);

    // Turn on 2FA, acting as the authenticator app.
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.getByRole("link", { name: /^Cuenta/ }).click();
    await page.getByRole("button", { name: "Activar 2FA" }).click();
    const secret = (await page.getByTestId("totp-secret").textContent())?.trim() ?? "";
    expect(secret).toMatch(/^[A-Z2-7]+=*$/);
    const used = new Set<string>();
    await page.getByLabel("Código de 6 dígitos").fill(await freshCode(secret, used));
    await page.getByRole("button", { name: "Confirmar y activar" }).click();
    await expect(page.getByText("Activada")).toBeVisible();

    // A new login stops at the 2FA step until the code is right.
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await logIn(page, account.email, account.password);
    await expect(page).toHaveURL(/\/login\/mfa/);
    await page.goto("/panel");
    await expect(page).toHaveURL(/\/login\/mfa/);

    await page.getByLabel("Código de 6 dígitos").fill("000000");
    await page.getByRole("button", { name: "Verificar" }).click();
    await expect(alert(page, "El código no es correcto")).toBeVisible();

    await page.getByLabel("Código de 6 dígitos").fill(await freshCode(secret, used));
    await page.getByRole("button", { name: "Verificar" }).click();
    await expect(page).toHaveURL(/\/panel$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Hola, ${account.business}`);

    // aal2 but not a platform admin: the superadmin area does not exist for this user.
    const admin = await page.goto("/admin");
    expect(admin?.status()).toBe(404);
  });

  test("sign-up answers the same for an existing email and sends no second email", async ({
    page,
  }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.context().clearCookies();
    const before = await countEmailsTo(page.request, account.email);

    await page.goto("/registro");
    await page.getByLabel("Nombre del comercio").fill("Otro comercio");
    await page.getByLabel("Rubro").selectOption({ label: "Panadería" });
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Contraseña").fill(account.password);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("status")).toContainText("Revisá tu email");
    await page.waitForTimeout(2_000);
    expect(await countEmailsTo(page.request, account.email)).toBe(before);
  });

  test("login errors are generic and the email gets rate limited", async ({ page }) => {
    const email = newAccount().email;
    for (let attempt = 1; attempt <= 5; attempt++) {
      await logIn(page, email, `Wrong-password-${attempt.toString()}`);
      await expect(alert(page, "Email o contraseña incorrectos")).toBeVisible();
    }
    await logIn(page, email, "Wrong-password-6");
    await expect(alert(page, "Demasiados intentos")).toBeVisible();
  });

  test("password recovery by email", async ({ page }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.context().clearCookies();

    await page.goto("/recuperar");
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: "Enviar enlace" }).click();
    await expect(page.getByRole("status")).toContainText("Revisá tu email");

    // The newest email to this address is now the recovery one.
    await expect.poll(() => countEmailsTo(page.request, account.email)).toBe(2);
    const link = await waitForAuthLink(page.request, account.email);
    expect(link).toContain("type=recovery");
    await page.goto(link);
    await expect(page).toHaveURL(/\/restablecer$/);

    const changedPassword = newPassword();
    await page.getByLabel("Contraseña nueva").fill(changedPassword);
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(page).toHaveURL(/\/panel$/);

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await logIn(page, account.email, changedPassword);
    await expect(page).toHaveURL(/\/panel$/);
  });

  test("weak passwords are rejected before reaching Supabase", async ({ page }) => {
    await page.goto("/registro");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Nombre del comercio").fill("Comercio");
    await page.getByLabel("Rubro").selectOption({ label: "Cafetería" });
    await page.getByLabel("Email").fill(newAccount().email);
    // The checklist follows each keystroke: the length is missing, a number is there.
    await page.getByLabel("Contraseña").fill("corta1");
    const rules = page.getByRole("listitem");
    await expect(rules.filter({ hasText: "Entre 12 y 72 caracteres" })).toContainText("(falta)");
    await expect(rules.filter({ hasText: "Un número" })).toContainText("(cumplido)");
    await page.getByLabel("Contraseña").fill("corta");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByText("Mínimo 12 caracteres").last()).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toHaveAttribute("aria-invalid", "true");
  });
});

test.describe("access barriers", () => {
  test("the panel requires a session", async ({ page }) => {
    await page.goto("/panel/ajustes/cuenta");
    await expect(page).toHaveURL(/\/login\?next=%2Fpanel%2Fajustes%2Fcuenta$/);
    await page.goto("/en/panel");
    await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Fpanel$/);
  });

  test("the superadmin area requires a session", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  });

  test("auth links reject tampered tokens and open redirects", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=forged&type=email&next=https://evil.example/x");
    await expect(page).toHaveURL(/\/login\?error=link$/);
    await expect(alert(page, "El enlace no es válido")).toBeVisible();
  });
});

test.describe("redirect targets after login", () => {
  test.skip(({ isMobile }) => isMobile, "auth flows run on the desktop project only");

  test("dot-segment tricks in next never leave the site", async ({ page }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);
    await page.context().clearCookies();

    await page.goto("/login?next=" + encodeURIComponent("/.//evil.example"));
    await page.getByLabel("Email").fill(account.email);
    await page.getByLabel("Contraseña").fill(account.password);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:3000\/panel$/);
  });

  test("without 2FA, the superadmin area leads to 2FA setup (no business needed)", async ({
    page,
  }) => {
    await signUpAndConfirm(page, newAccount());
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/seguridad\?next=%2Fadmin$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verificación en dos pasos");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("ended sessions", () => {
  test.skip(({ isMobile }) => isMobile, "auth flows run on the desktop project only");

  test("a session closed elsewhere goes to login, never to an error page", async ({
    page,
    browser,
  }) => {
    const account = newAccount();
    await signUpAndConfirm(page, account);

    // Same cookies in a second browser, as if the owner had two devices.
    const other = await browser.newContext({ storageState: await page.context().storageState() });
    const otherPage = await other.newPage();
    await otherPage.goto("/panel");
    await expect(otherPage).toHaveURL(/\/panel$/);

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login/);

    for (const path of ["/panel", "/panel/ajustes/cuenta"]) {
      const response = await otherPage.goto(path);
      expect(response?.status()).toBeLessThan(500);
      await expect(otherPage).toHaveURL(/\/login/);
    }
    await other.close();
  });
});

test.describe("auth screens accessibility (axe, WCAG 2.2 AA)", () => {
  for (const path of ["/login", "/registro", "/recuperar", "/en/login", "/en/registro"]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${path} (${theme})`, async ({ page }) => {
        await chooseTheme(page, theme);
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(results.violations).toEqual([]);
      });
    }
  }
});

test.describe("language and Google return", () => {
  test("the site opens in Spanish even when the browser prefers English", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    const page = await context.newPage();
    await page.goto("/login");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await context.close();
  });

  test("a Google code that lands on the home page goes to the callback", async ({ request }) => {
    const response = await request.get("/?code=stray-code", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const location = new URL(response.headers().location ?? "", "http://localhost");
    expect(location.pathname).toBe("/auth/callback");
    expect(location.searchParams.get("code")).toBe("stray-code");
    expect(location.searchParams.get("next")).toBe("/panel");
  });
});
