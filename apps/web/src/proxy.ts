import { GEOREF_BASE_URL } from "@fidelly/geo";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/env";
import { routing } from "@/i18n/routing";
import { paths, splitLocale, withLocale } from "@/lib/paths";
import { buildContentSecurityPolicy, createNonce } from "@/security/csp";
import { refreshSession } from "@/server/supabase/proxy-session";

const handleI18nRouting = createIntlMiddleware(routing);

const supabaseOrigin = new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin;
const sentryOrigin = new URL(env.NEXT_PUBLIC_SENTRY_DSN).origin;
/** Map style, vector tiles, fonts and sprites (OpenFreeMap, ADR 0006). */
const mapTilesOrigin = "https://tiles.openfreemap.org";
/** Address lookup from the branch form (Georef, ADR 0006). */
const geocoderOrigin = new URL(GEOREF_BASE_URL).origin;
/** Turnstile widget iframe on the customer sign-up (CLAUDE.md §6.4); its script loads with the nonce. */
const turnstileOrigin = "https://challenges.cloudflare.com";
const servedOverHttps = new URL(env.NEXT_PUBLIC_APP_URL).protocol === "https:";

function isUnder(path: string, base: string): boolean {
  return path === base || path.startsWith(`${base}/`);
}

/**
 * Coarse access barriers. Pages check again on the server (src/server/auth/guards.ts); this
 * layer only avoids rendering protected pages for visitors without the right session.
 */
function barrier(request: NextRequest, claims: { aal?: unknown } | null): URL | null {
  // Server action calls are POSTs to the page URL. The wrappers check the session themselves
  // and answer with an error the form can show; a redirect here would be swallowed.
  if (request.method === "POST" && request.headers.has("next-action")) return null;
  const { locale, path } = splitLocale(request.nextUrl.pathname);
  const next = encodeURIComponent(`${request.nextUrl.pathname}${request.nextUrl.search}`);
  const protectedArea = isUnder(path, paths.panel) || isUnder(path, paths.admin);
  if (protectedArea && !claims) {
    return new URL(`${withLocale(locale, paths.login)}?next=${next}`, request.url);
  }
  // Superadmin area: 2FA is mandatory (CLAUDE.md §6.3).
  if (isUnder(path, paths.admin) && claims?.aal !== "aal2") {
    return new URL(`${withLocale(locale, paths.loginMfa)}?next=${next}`, request.url);
  }
  return null;
}

/**
 * Supabase sends the OAuth return to the Site URL (the home page) when the redirect it was asked
 * for is not on its allow list. The code would then sit unused on the home page and the owner
 * would have to pick their Google account twice. A code on the home page goes to the callback.
 */
function strayOAuthCode(request: NextRequest): URL | null {
  if (request.method !== "GET") return null;
  const code = request.nextUrl.searchParams.get("code");
  const { locale, path } = splitLocale(request.nextUrl.pathname);
  if (!code || path !== "/") return null;
  const callback = new URL("/auth/callback", request.url);
  callback.searchParams.set("code", code);
  callback.searchParams.set("next", withLocale(locale, paths.panel));
  return callback;
}

/**
 * Runs before every page request:
 * 1. a fresh nonce and the Content-Security-Policy (CLAUDE.md §6.6);
 * 2. Supabase session refresh and access barriers;
 * 3. locale routing (next-intl), except for the /auth/* route handlers.
 */
export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === "development",
    upgradeInsecureRequests: servedOverHttps,
    connectSources: [supabaseOrigin, sentryOrigin, mapTilesOrigin, geocoderOrigin],
    imageSources: [supabaseOrigin, mapTilesOrigin],
    formActionSources: [supabaseOrigin],
    frameSources: [turnstileOrigin],
  });

  // Next.js reads the nonce from the request's CSP header and applies it to its own scripts.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);

  const session = await refreshSession(request);
  const redirectTo = strayOAuthCode(request) ?? barrier(request, session.claims);

  let response: NextResponse;
  if (redirectTo) {
    response = NextResponse.redirect(redirectTo);
  } else if (isUnder(request.nextUrl.pathname, "/auth")) {
    response = NextResponse.next({ request });
  } else {
    response = handleI18nRouting(request);
  }

  response.headers.set("Content-Security-Policy", csp);
  return session.apply(response);
}

export const config = {
  // Pages and auth route handlers: API routes, Next.js internals, static files and the share
  // images (`opengraph-image`, already under their locale, e.g. /es/...) are excluded.
  matcher: ["/((?!api|_next|_vercel|v1|.*\\..*|.*/opengraph-image).*)"],
};
