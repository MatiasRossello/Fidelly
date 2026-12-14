import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { inject } from "vitest";
import type { VerifiedClaims } from "../../src/client";

/**
 * Creates a real, confirmed user through Supabase Auth and signs in with a password, returning
 * the claims verified by Auth — the same path the app follows on every request.
 */
export async function signUpVerifiedUser(): Promise<{ userId: string; claims: VerifiedClaims }> {
  const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = inject("supabase");
  const email = `owner-${randomUUID()}@fidelly.test`;
  const password = `Pw-${randomUUID()}`;

  const admin = createClient(API_URL, SECRET_KEY, { auth: { persistSession: false } });
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;

  const client = createClient(API_URL, PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;

  const { data, error } = await client.auth.getClaims();
  if (error || !data) throw error ?? new Error("no claims");
  return { userId: created.data.user.id, claims: data.claims };
}
