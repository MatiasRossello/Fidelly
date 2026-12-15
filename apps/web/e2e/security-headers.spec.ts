import { expect, test } from "@playwright/test";

/** Security headers on real responses (CLAUDE.md §6.6, FASES.md Fase 0 criterion 7). */
test.describe("security headers", () => {
  test("pages carry a strict CSP with a per-request nonce", async ({ request }) => {
    const first = await request.get("/");
    const second = await request.get("/");
    expect(first.ok()).toBe(true);

    const csp = first.headers()["content-security-policy"] ?? "";
    expect(csp).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/);
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");

    const nonceOf = (policy: string) => /'nonce-([^']+)'/.exec(policy)?.[1];
    expect(nonceOf(csp)).toBeTruthy();
    expect(nonceOf(second.headers()["content-security-policy"] ?? "")).not.toBe(nonceOf(csp));
  });

  test("Next.js scripts carry the nonce of the response", async ({ request }) => {
    const response = await request.get("/");
    const nonce = /'nonce-([^']+)'/.exec(response.headers()["content-security-policy"] ?? "")?.[1];
    const html = await response.text();
    const scriptNonces = [...html.matchAll(/<script[^>]*\snonce="([^"]+)"/g)].map((m) => m[1]);
    expect(scriptNonces.length).toBeGreaterThan(0);
    expect(new Set(scriptNonces)).toEqual(new Set([nonce]));
  });

  for (const path of ["/", "/en", "/login"]) {
    test(`static security headers on ${path}`, async ({ request }) => {
      const headers = (await request.get(path)).headers();
      expect(headers["strict-transport-security"]).toBe(
        "max-age=63072000; includeSubDomains; preload",
      );
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["permissions-policy"]).toContain("camera=()");
      expect(headers["permissions-policy"]).toContain("geolocation=()");
      expect(headers["x-powered-by"]).toBeUndefined();
    });
  }

  for (const path of ["/panel/escaner", "/en/panel/escaner"]) {
    test(`the camera is allowed only on the scanner: ${path}`, async ({ request }) => {
      const headers = (await request.get(path, { maxRedirects: 0 })).headers();
      expect(headers["permissions-policy"]).toContain("camera=(self)");
      expect(headers["permissions-policy"]).toContain("geolocation=()");
    });
  }

  test("API routes do not allow other origins (CORS closed)", async ({ request }) => {
    const response = await request.fetch("/api/inngest", {
      method: "OPTIONS",
      headers: { Origin: "https://attacker.example", "Access-Control-Request-Method": "POST" },
    });
    expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
  });
});

test.describe("CSP in a real browser", () => {
  for (const path of ["/", "/en"]) {
    test(`${path} loads with no CSP violations`, async ({ page }) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (/content security policy/i.test(message.text())) violations.push(message.text());
      });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Hydration ran: the theme select (client component) reflects next-themes.
      await expect(page.locator("html")).toHaveAttribute("class", /light|dark/);
      expect(violations).toEqual([]);
    });
  }
});
