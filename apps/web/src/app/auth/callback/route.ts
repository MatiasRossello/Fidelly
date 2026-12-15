import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { paths, safeNextPath, splitLocale, withLocale } from "@/lib/paths";
import { resolvePostSignInPath } from "@/server/auth/post-sign-in";
import { publicRoute } from "@/server/public-route";
import { createSupabaseServerClient } from "@/server/supabase/server";

function nextPathOf(request: NextRequest): string {
  return safeNextPath(request.nextUrl.searchParams.get("next"), paths.panel);
}

function loginWithError(request: NextRequest): Response {
  const { locale } = splitLocale(nextPathOf(request));
  return NextResponse.redirect(
    new URL(`${withLocale(locale, paths.login)}?error=oauth`, request.url),
  );
}

/** Return from Google OAuth (PKCE): exchanges the code for a session. */
export const GET = publicRoute({
  name: "auth.oauth-callback",
  query: z.object({ code: z.string().min(1).max(512), next: z.string().max(512).optional() }),
  onError: (_code, request) => loginWithError(request),
  handler: async ({ request, query }) => {
    const next = nextPathOf(request);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(query.code);
    if (error) return loginWithError(request);
    const destination = await resolvePostSignInPath(supabase, splitLocale(next).locale, next);
    return NextResponse.redirect(new URL(destination, request.url));
  },
});
