import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The real /api/inngest route in cloud (production) mode: anything without a valid Inngest
 * signature is rejected (CLAUDE.md §6.4). The key is random per run; nothing is sent anywhere.
 */
const saved = { ...process.env };

beforeAll(() => {
  process.env.INNGEST_DEV = "0";
  process.env.INNGEST_SIGNING_KEY = `signkey-prod-${randomBytes(32).toString("hex")}`;
  // The route wires the jobs at import time; requests are rejected before anything connects.
  process.env.INNGEST_EVENT_KEY ??= randomBytes(16).toString("hex");
  process.env.DATABASE_URL ??= "postgres://unused@127.0.0.1:9/unused";
  process.env.SUPABASE_SECRET_KEY ??= randomBytes(16).toString("hex");
  process.env.UPSTASH_REDIS_REST_URL ??= "https://unused.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN ??= randomBytes(16).toString("hex");
  process.env.TURNSTILE_SECRET_KEY ??= randomBytes(16).toString("hex");
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ??= randomBytes(16).toString("hex");
  process.env.NEXT_PUBLIC_APP_URL ??= "http://localhost:3000";
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:9";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= randomBytes(16).toString("hex");
  process.env.NEXT_PUBLIC_SENTRY_DSN ??= "https://unused@sentry.invalid/1";
});

afterAll(() => {
  process.env = saved;
});

async function call(headers: Record<string, string>) {
  const { POST } = await import("@/app/api/inngest/route");
  const url = "http://localhost:3000/api/inngest?fnId=fidelly-system-ping&stepId=step";
  const request = new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ event: { name: "system/ping", data: {} }, events: [], steps: {} }),
  });
  return POST(request, undefined);
}

describe("/api/inngest in cloud mode", () => {
  it("rejects a request without signature", async () => {
    const response = await call({});
    expect(response.status).toBe(401);
  });

  it("rejects a forged signature", async () => {
    const forged = `t=${Math.floor(Date.now() / 1000)}&s=${randomBytes(32).toString("hex")}`;
    const response = await call({ "x-inngest-signature": forged });
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain("answeredAt");
  });
});
