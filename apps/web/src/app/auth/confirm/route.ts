import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { paths, safeNextPath, splitLocale, withLocale } from "@/lib/paths";
import { resolvePostSignInPath } from "@/server/auth/post-sign-in";
import { publicRoute } from "@/server/public-route";
import { createSupabaseServerClient } from "@/server/supabase/server";

/** `next` arrives as an absolute URL ({{ .RedirectTo }}); keep only its path on this site. */
function nextPathOf(request: NextRequest): string {
  const raw = request.nextUrl.searchParams.get("next");
  const url = raw ? URL.parse(raw, request.nextUrl.origin) : null;
  const sameSite = url?.origin === request.nextUrl.origin;
  return safeNextPath(sameSite ? `${url.pathname}${url.search}` : null, paths.panel);
}

function loginWithError(request: NextRequest): Response {
  const { locale } = splitLocale(nextPathOf(request));
  return NextResponse.redirect(
    new URL(`${withLocale(locale, paths.login)}?error=link`, request.url),
  );
}

/**
 * Landing of the links in auth emails (sign-up confirmation, password recovery). Verifies the
 * token server-side, so the link works even on another device than the one that signed up.
 */
export const GET = publicRoute({
  name: "auth.confirm",
  query: z.object({
    token_hash: z.string().min(1).max(512),
    type: z.enum(["email", "signup", "recovery"]),
    next: z.string().max(2048).optional(),
  }),
  onError: (_code, request) => loginWithError(request),
  handler: async ({ request, query }) => {
    const next = nextPathOf(request);
    const { locale } = splitLocale(next);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({
      type: query.type,
      token_hash: query.token_hash,
    });
    if (error) return loginWithError(request);

    const destination =
      query.type === "recovery"
        ? withLocale(locale, paths.resetPassword)
        : await resolvePostSignInPath(supabase, locale, next);
    return NextResponse.redirect(new URL(destination, request.url));
  },
});
