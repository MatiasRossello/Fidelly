import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { chooseTheme } from "./support/theme";

/**
 * Public SEO: the pages of each business type, structured data, share images, sitemap and
 * robots. Local runs are not production, so canonical URLs point at the local origin.
 */
test.skip(({ isMobile }) => isMobile, "a single desktop run covers markup; axe checks widths");

const industries = [
  "cafeterias",
  "peluquerias-y-barberias",
  "restaurantes-y-heladerias",
  "tiendas-y-lavaderos",
];

async function structuredTypes(page: Page): Promise<string[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((block) => (JSON.parse(block) as { "@type": string })["@type"]);
}

/** Motion keeps the opacity fades under reduced motion: axe has to measure the final colours. */
async function waitForFades(page: Page) {
  await page.waitForFunction(
    () =>
      // Motion writes the animated opacity inline; decorative layers keep theirs in classes.
      Array.from(document.querySelectorAll<HTMLElement>("main [style*='opacity']")).every(
        (element) => {
          // Not yet in view, Motion parks them at 0.001.
          const opacity = Number(element.style.opacity);
          return opacity <= 0.01 || opacity === 1;
        },
      ),
    undefined,
    { polling: 200, timeout: 10_000 },
  );
}

async function trackCsp(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction("__reportCsp", (line: string) => violations.push(line));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      void (window as unknown as { __reportCsp: (line: string) => Promise<void> }).__reportCsp(
        `${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  return violations;
}

test("the home page has structured data, hreflang and a 1200×630 share image", async ({
  page,
  request,
}) => {
  await page.goto("/");
  expect(await structuredTypes(page)).toEqual([
    "Organization",
    "WebSite",
    "SoftwareApplication",
    "FAQPage",
  ]);
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute(
    "content",
    "en_US",
  );

  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toBeTruthy();
  const response = await request.get(image ?? "", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const png = await response.body();
  // PNG header: width and height are big-endian at bytes 16 and 20.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);

  // Internal links to every business page.
  for (const industry of industries) {
    await expect(page.locator(`main a[href="/para/${industry}"]`)).toHaveCount(1);
  }
});

test("every business page answers in both languages with its own metadata", async ({ page }) => {
  for (const industry of industries) {
    for (const prefix of ["", "/en"]) {
      const response = await page.goto(`${prefix}/para/${industry}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${prefix}/para/${industry}$`),
      );
      expect(await structuredTypes(page)).toEqual(["BreadcrumbList", "FAQPage"]);
    }
  }
  const missing = await page.goto("/para/heladeria-inventada");
  expect(missing?.status()).toBe(404);
});

test("section links on a business page go back to the home sections", async ({ page }) => {
  await page.goto("/para/cafeterias");
  await page.locator("footer").getByRole("link", { name: "Precios" }).click();
  await expect(page).toHaveURL(/\/#precios$/);
});

test("business pages are accessible in light and dark, without CSP violations", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const violations = await trackCsp(page);
  for (const theme of ["light", "dark"] as const) {
    await chooseTheme(page, theme);
    for (const width of [390, 820, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/para/peluquerias-y-barberias");
      await expect(page.locator("html")).toHaveClass(new RegExp(theme));
      await expect(page.getByRole("status").filter({ hasText: /Fidelly/ })).toHaveCount(0);
      await waitForFades(page);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        results.violations.map((violation) => ({
          id: violation.id,
          theme,
          width,
          nodes: violation.nodes.map(
            (node) => `${node.target.join(" ")} ${node.failureSummary ?? ""}`,
          ),
        })),
      ).toEqual([]);
    }
  }
  expect(violations).toEqual([]);
});

test("the sitemap lists the indexable pages and robots keeps private areas out", async ({
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap.match(/<loc>/g)).toHaveLength(10);
  for (const industry of industries) {
    expect(sitemap).toContain(`/para/${industry}</loc>`);
    expect(sitemap).toContain(`/en/para/${industry}</loc>`);
  }
  expect(sitemap).not.toContain("privacidad");

  const robots = await (await request.get("/robots.txt")).text();
  for (const path of ["/panel", "/admin", "/en/panel"]) {
    expect(robots).toContain(`Disallow: ${path}\n`);
  }
});
