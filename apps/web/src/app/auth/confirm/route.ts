import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { paths, safeNextPath, splitLocale, withLocale } from "@/lib/paths";
import { resolvePostSignInPath } from "@/server/auth/post-sign-in";
import { createSupabaseServerClient } from "@/server/supabase/server";

const querySchema = z.object({
  token_hash: z.string().min(1).max(512),
  type: z.enum(["email", "signup", "recovery"]),
  next: z.string().max(2048).optional(),
});

/**
 * Landing of the links in auth emails (sign-up confirmation, password recovery). Verifies the
 * token server-side, so the link works even on another device than the one that signed up.
 */
export async function GET(request: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  const nextRaw = query.success ? query.data.next : undefined;
  // `next` arrives as an absolute URL ({{ .RedirectTo }}); keep only its path on this site.
  const nextUrl = nextRaw ? URL.parse(nextRaw, request.nextUrl.origin) : null;
  const sameSite = nextUrl?.origin === request.nextUrl.origin;
  const next = safeNextPath(sameSite ? `${nextUrl.pathname}${nextUrl.search}` : null, paths.panel);
  const { locale } = splitLocale(next);

  if (!query.success) {
    return NextResponse.redirect(
      new URL(`${withLocale(locale, paths.login)}?error=link`, request.url),
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    type: query.data.type,
    token_hash: query.data.token_hash,
  });
  if (error) {
    return NextResponse.redirect(
      new URL(`${withLocale(locale, paths.login)}?error=link`, request.url),
    );
  }

  const destination =
    query.data.type === "recovery"
      ? withLocale(locale, paths.resetPassword)
      : await resolvePostSignInPath(supabase, locale, next);
  return NextResponse.redirect(new URL(destination, request.url));
}
