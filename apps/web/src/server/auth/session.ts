import "server-only";
import type { VerifiedClaims } from "@fidelly/db";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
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
 * Name to show for the signed-in user: the name Google shares, otherwise the part of the email
 * before the "@". Only the user sees it (the panel's account block).
 */
export function displayNameOf(claims: SessionClaims): string {
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  for (const key of ["full_name", "name"]) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim().slice(0, 80);
  }
  return claims.email?.split("@")[0] ?? "";
}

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

/**
 * Verified TOTP factors of the signed-in user, or null when the session no longer exists on
 * the server (logged out elsewhere, revoked) even though its JWT has not expired yet.
 */
export async function listVerifiedFactors(supabase: SupabaseServerClient) {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (isAuthSessionMissingError(error)) return null;
  if (error) throw error;
  // `totp` only lists verified factors.
  return data.totp;
}

/**
 * Where this session stands: "ok", "mfa" (has 2FA, not passed yet in this session) or
 * "ended" (the JWT is valid but the session was closed on the server).
 */
export async function sessionStep(
  supabase: SupabaseServerClient,
  claims: SessionClaims,
): Promise<"ok" | "mfa" | "ended"> {
  const factors = await listVerifiedFactors(supabase);
  if (!factors) return "ended";
  return claims.aal !== "aal2" && factors.length > 0 ? "mfa" : "ok";
}

/** Whether the user's email is confirmed, read from Supabase Auth (server-verified). */
export async function isEmailVerified(supabase: SupabaseServerClient): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser();
  if (error) return false;
  return Boolean(data.user.email_confirmed_at);
}
