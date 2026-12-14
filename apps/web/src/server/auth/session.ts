import "server-only";
import type { VerifiedClaims } from "@fidelly/db";
import { z } from "zod";
import type { SupabaseServerClient } from "@/server/supabase/server";

const claimsSchema = z
  .object({
    sub: z.uuid(),
    role: z.literal("authenticated"),
    aal: z.enum(["aal1", "aal2"]).optional(),
    email: z.email().optional(),
  })
  .loose();

export type SessionClaims = VerifiedClaims & z.infer<typeof claimsSchema>;

/**
 * Claims of the signed-in user, verified by Supabase Auth (`getClaims`, never `getSession`),
 * or null when there is no valid session.
 */
export async function getSessionClaims(
  supabase: SupabaseServerClient,
): Promise<SessionClaims | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;
  const parsed = claimsSchema.safeParse(data.claims);
  return parsed.success ? parsed.data : null;
}

/** True when the user has a verified 2FA factor but this session has not passed it yet. */
export async function needsMfaStep(
  supabase: SupabaseServerClient,
  claims: SessionClaims,
): Promise<boolean> {
  if (claims.aal === "aal2") return false;
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  // `totp` only lists verified factors.
  return data.totp.length > 0;
}

/** Whether the user's email is confirmed, read from Supabase Auth (server-verified). */
export async function isEmailVerified(supabase: SupabaseServerClient): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser();
  if (error) return false;
  return Boolean(data.user.email_confirmed_at);
}
