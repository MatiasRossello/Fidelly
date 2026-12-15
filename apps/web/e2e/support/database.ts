import postgres from "postgres";

/**
 * Direct read access to the local Supabase database, to check what the app wrote (business
 * rows, audit entries). Tests never write through it.
 */
export function openDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing: e2e tests read it from apps/web/.env.local");
  return postgres(url, { max: 1, prepare: false });
}
