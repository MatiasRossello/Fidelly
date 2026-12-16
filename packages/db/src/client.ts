import "server-only";
import { sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const databases = new Map<string, Database>();

/**
 * One connection pool per URL and process. `prepare: false` because Supabase's pooler
 * in transaction mode does not support prepared statements (CLAUDE.md §6.2).
 * The returned handle connects as a privileged role: never query it directly, always go
 * through `withRls` (user requests) or `withServiceRole` (background jobs).
 */
export function getDatabase(url: string): Database {
  const existing = databases.get(url);
  if (existing) return existing;
  const client = postgres(url, { prepare: false, max: 5 });
  const database = drizzle({ client, schema });
  databases.set(url, database);
  return database;
}

/** Claims of a JWT already verified by Supabase Auth (`auth.getClaims()`), never decoded by hand. */
export interface VerifiedClaims {
  readonly sub: string;
  readonly role: string;
  readonly aal?: string;
  readonly [claim: string]: unknown;
}

/**
 * Runs `work` in a transaction as the `authenticated` role with the user's claims, so every
 * statement is filtered by RLS exactly like a Supabase Data API request (ADR 0002).
 * Values are passed as parameters, never interpolated.
 */
export async function withRls<T>(
  database: Database,
  claims: VerifiedClaims,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  if (claims.role !== "authenticated" || claims.sub.length === 0) {
    throw new Error("withRls requires the claims of an authenticated user");
  }
  return database.transaction(async (tx) => {
    await tx.execute(sql`
      select
        set_config('request.jwt.claims', ${JSON.stringify(claims)}, true),
        set_config('request.jwt.claim.sub', ${claims.sub}, true),
        set_config('role', 'authenticated', true)
    `);
    return work(tx);
  });
}

/**
 * Runs `work` in a transaction as Supabase's `anon` role: for the public sign-up page and form.
 * anon reads no table; it may only call the security definer functions granted to it, which
 * write atomically and answer only what the page may know (ADR 0007).
 */
export async function withAnon<T>(
  database: Database,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return database.transaction(async (tx) => {
    await tx.execute(sql`
      select
        set_config('request.jwt.claims', ${JSON.stringify({ role: "anon" })}, true),
        set_config('role', 'anon', true)
    `);
    return work(tx);
  });
}
