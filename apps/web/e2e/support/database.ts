import postgres from "postgres";

/**
 * Direct access to the local Supabase database, to check what the app wrote (business rows,
 * audit entries). The only write is `approveBusiness`, which stands in for the superadmin.
 */
export function openDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL missing: e2e tests read it from apps/web/.env.local");
  return postgres(url, { max: 1, prepare: false });
}

/** Activates the business a new account registered (ADR 0015). */
export async function approveBusiness(ownerEmail: string): Promise<void> {
  const sql = openDatabase();
  try {
    await sql`
      update public.businesses b set status = 'active'
      from public.business_members m
      join auth.users u on u.id = m.user_id
      where m.business_id = b.id and u.email = ${ownerEmail}
    `;
  } finally {
    await sql.end();
  }
}
