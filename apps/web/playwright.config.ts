import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import { testAppleWalletEnv } from "./e2e/support/apple";

// Same environment as the app (local Supabase, Upstash): tests read DATABASE_URL from it.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Without real Apple values, a self-signed stand-in (set once: workers inherit process.env).
if (!process.env.APPLE_PASS_TYPE_IDENTIFIER) Object.assign(process.env, testAppleWalletEnv());

const port = 3000;
const baseURL = `http://localhost:${port}`;

/**
 * Browser tests against a production build (`next build && next start`) with the real local
 * Supabase stack and the real external services configured in .env.local.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    // Argentina first: Spanish unless a test opens an /en page (next-intl reads Accept-Language).
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    // No fades or colour transitions: axe measures contrast on the final colours, not on a
    // frame in between (globals.css cuts animations under prefers-reduced-motion).
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm build && pnpm start",
    url: baseURL,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    // Fresh rate-limit counters per run: repeated runs within a window do not add up.
    env: { RATE_LIMIT_NAMESPACE: `e2e-${Date.now().toString(36)}` },
  },
});
