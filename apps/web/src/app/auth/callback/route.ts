import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { paths, safeNextPath, splitLocale, withLocale } from "@/lib/paths";
import { resolvePostSignInPath } from "@/server/auth/post-sign-in";
import { createSupabaseServerClient } from "@/server/supabase/server";

const querySchema = z.object({
  code: z.string().min(1).max(512),
  next: z.string().max(512).optional(),
});

/** Return from Google OAuth (PKCE): exchanges the code for a session. */
export async function GET(request: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  const next = safeNextPath(query.success ? query.data.next : null, paths.panel);
  const { locale } = splitLocale(next);
  const loginError = new URL(`${withLocale(locale, paths.login)}?error=oauth`, request.url);

  if (!query.success) return NextResponse.redirect(loginError);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(query.data.code);
  if (error) return NextResponse.redirect(loginError);

  const destination = await resolvePostSignInPath(supabase, locale, next);
  return NextResponse.redirect(new URL(destination, request.url));
}
