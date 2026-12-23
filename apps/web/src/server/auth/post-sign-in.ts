import "server-only";
import { localeSchema, type Locale } from "@fidelly/domain";
import { paths, withLocale } from "@/lib/paths";
import { getSessionClaims, isEmailVerified, sessionStep } from "@/server/auth/session";
import { findBusinessOf, registerBusinessFor } from "@/server/business";
import { logger } from "@/server/logger";
import { getRequestContext } from "@/server/request-context";
import type { SupabaseServerClient } from "@/server/supabase/server";

/**
 * Where a user goes right after a successful first factor (password, email link or Google):
 * 2FA step if they have a factor, business creation on the first verified sign-in
 * (FASES.md Fase 0), otherwise `next`.
 */
export async function resolvePostSignInPath(
  supabase: SupabaseServerClient,
  locale: Locale,
  next: string,
): Promise<string> {
  const claims = await getSessionClaims(supabase);
  if (!claims) return withLocale(locale, paths.login);

  const step = await sessionStep(supabase, claims);
  if (step === "ended") return withLocale(locale, paths.login);
  if (step === "mfa") {
    return `${withLocale(locale, paths.loginMfa)}?next=${encodeURIComponent(next)}`;
  }

  const business = await findBusinessOf(claims);
  if (business) {
    if (business.status === "suspended") return withLocale(locale, paths.suspended);
    return business.status === "pending" ? withLocale(locale, paths.pending) : next;
  }

  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const businessName = typeof metadata.business_name === "string" ? metadata.business_name : null;
  if (!businessName) return withLocale(locale, paths.onboarding);

  const preferred = localeSchema.safeParse(metadata.locale);
  const result = await registerBusinessFor(
    claims,
    {
      businessName,
      category: metadata.business_category,
      locale: preferred.success ? preferred.data : locale,
      emailVerified: await isEmailVerified(supabase),
    },
    await getRequestContext(),
  );
  if (result.ok || result.error.code === "already_registered") return next;
  logger.warn("business.register_after_sign_in_failed", { code: result.error.code });
  return withLocale(locale, paths.onboarding);
}
