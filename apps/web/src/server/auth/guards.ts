import "server-only";
import { localeSchema } from "@fidelly/domain";
import { getLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { paths, withLocale } from "@/lib/paths";
import { getSessionClaims, sessionStep } from "@/server/auth/session";
import { findBusinessOf, isPlatformAdminSession } from "@/server/business";
import { createSupabaseServerClient } from "@/server/supabase/server";

async function currentLocale() {
  return localeSchema.parse(await getLocale());
}

/** Signed-in user (any business state). Redirects to login otherwise. */
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const claims = await getSessionClaims(supabase);
  const locale = await currentLocale();
  if (!claims) redirect(withLocale(locale, paths.login));
  return { supabase, claims, locale };
}

/** Signed-in user who already passed 2FA if they have it enabled. */
export async function requireFullySignedInUser() {
  const session = await requireUser();
  const step = await sessionStep(session.supabase, session.claims);
  if (step === "ended") redirect(withLocale(session.locale, paths.login));
  if (step === "mfa") redirect(withLocale(session.locale, paths.loginMfa));
  return session;
}

/** Business owner for the panel; without a business, goes to onboarding. */
export async function requireOwner() {
  const session = await requireFullySignedInUser();
  const business = await findBusinessOf(session.claims);
  if (!business) redirect(withLocale(session.locale, paths.onboarding));
  if (business.status === "suspended") redirect(withLocale(session.locale, paths.suspended));
  if (business.status === "pending") redirect(withLocale(session.locale, paths.pending));
  return { ...session, business };
}

/**
 * Platform superadmin with a 2FA session (CLAUDE.md §6.3). src/proxy.ts already demands aal2
 * on /admin; anyone else gets a 404 so the route does not reveal itself.
 */
export async function requirePlatformAdmin() {
  const session = await requireUser();
  if (session.claims.aal !== "aal2") redirect(withLocale(session.locale, paths.loginMfa));
  if (!(await isPlatformAdminSession(session.claims))) notFound();
  return session;
}
