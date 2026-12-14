import createIntlMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { env } from "@/env";
import { routing } from "@/i18n/routing";
import { buildContentSecurityPolicy, createNonce } from "@/security/csp";

const handleI18nRouting = createIntlMiddleware(routing);

const supabaseOrigin = new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin;
const sentryOrigin = new URL(env.NEXT_PUBLIC_SENTRY_DSN).origin;
const servedOverHttps = new URL(env.NEXT_PUBLIC_APP_URL).protocol === "https:";

/**
 * Runs before every page request:
 * 1. a fresh nonce and the Content-Security-Policy (CLAUDE.md §6.6);
 * 2. locale routing (next-intl).
 */
export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === "development",
    upgradeInsecureRequests: servedOverHttps,
    connectSources: [supabaseOrigin, sentryOrigin],
    formActionSources: [supabaseOrigin],
  });

  // Next.js reads the nonce from the request's CSP header and applies it to its own scripts.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);

  const response = handleI18nRouting(request);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Pages only: API routes, Next.js internals and static files are excluded.
  matcher: ["/((?!api|_next|_vercel|v1|.*\\..*).*)"],
};
