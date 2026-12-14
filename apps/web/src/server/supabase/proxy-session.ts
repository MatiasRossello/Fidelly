import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { env } from "@/env";

interface PendingCookie {
  name: string;
  value: string;
  options: Parameters<NextResponse["cookies"]["set"]>[2];
}

export interface ProxySession {
  /** Verified claims, or null without a valid session. */
  readonly claims: { sub: string; aal?: unknown } | null;
  /** Copies refreshed auth cookies and their no-cache headers onto the final response. */
  apply(response: NextResponse): NextResponse;
}

/**
 * Refreshes the Supabase session for this request (`getClaims`, which verifies the JWT).
 * Refreshed cookies are written to the request, so pages rendered now see them, and later to
 * whatever response the proxy returns (CLAUDE.md §6.3, @supabase/ssr).
 */
export async function refreshSession(request: NextRequest): Promise<ProxySession> {
  const pending: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value, options } of cookiesToSet) {
            request.cookies.set(name, value);
            pending.push({ name, value, options });
          }
          Object.assign(pendingHeaders, headers);
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims ?? null;

  return {
    claims: claims ? { sub: claims.sub, aal: claims.aal } : null,
    apply(response) {
      for (const { name, value, options } of pending) response.cookies.set(name, value, options);
      for (const [key, value] of Object.entries(pendingHeaders)) response.headers.set(key, value);
      return response;
    },
  };
}
