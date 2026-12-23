import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { registerBusiness, userIdSchema, type Business } from "@fidelly/domain";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { inject } from "vitest";
import { getDatabase, withRls, type VerifiedClaims } from "../../src/client";
import { DrizzleBusinessRepository } from "../../src/repositories/business-repository";

/**
 * Creates a real, confirmed user through Supabase Auth and signs in with a password, returning
 * the claims verified by Auth — the same path the app follows on every request.
 */
export interface TestOwner {
  readonly userId: string;
  readonly claims: VerifiedClaims;
  /** Signed-in Supabase client (Storage requests as this user). */
  readonly client: SupabaseClient;
}

export async function signUpVerifiedUser(): Promise<TestOwner> {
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
  return { userId: created.data.user.id, claims: data.claims, client };
}

/** A verified owner with a business registered through the real sign-up function. */
export async function ownerWithBusiness(name: string): Promise<TestOwner & { business: Business }> {
  const owner = await signUpVerifiedUser();
  const database = getDatabase(inject("supabase").DB_URL);
  const result = await withRls(database, owner.claims, (tx) =>
    registerBusiness(
      {
        businesses: new DrizzleBusinessRepository(tx, { ip: null, userAgent: null }),
        clock: { now: () => new Date() },
        ids: { uuid: () => randomUUID() },
      },
      {
        userId: userIdSchema.parse(owner.userId),
        emailVerified: true,
        businessName: name,
        locale: "es",
      },
    ),
  );
  if (!result.ok) throw new Error(result.error.code);
  // New businesses wait for approval (ADR 0015): activate it as the platform would.
  await database.execute(
    sql`update public.businesses set status = 'active' where id = ${result.value.id}`,
  );
  return { ...owner, business: { ...result.value, status: "active" } };
}
