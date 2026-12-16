import { is, sql } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, inject, it } from "vitest";
import { getDatabase } from "../../src/client";
import * as schema from "../../src/schema";

const tables = Object.values(schema).flatMap((value) => (is(value, PgTable) ? [value] : []));

interface ColumnRow extends Record<string, unknown> {
  column_name: string;
  is_nullable: "YES" | "NO";
  data_type: string;
  udt_name: string;
}

describe("Drizzle schema mirrors the SQL migrations (ADR 0002)", () => {
  const database = getDatabase(inject("supabase").DB_URL);

  it("covers every table of the migrations", () => {
    expect(tables.map((table) => getTableConfig(table).name).sort()).toEqual([
      "apple_passes",
      "apple_registrations",
      "audit_log",
      "birthday_benefits",
      "branch_hours",
      "branch_presence",
      "branches",
      "business_members",
      "businesses",
      "campaign_deliveries",
      "campaigns",
      "cards",
      "customer_tags",
      "customers",
      "google_classes",
      "google_objects",
      "job_failures",
      "outbox_events",
      "pass_notifications",
      "platform_admins",
      "programs",
      "redemptions",
      "stamp_events",
      "tags",
    ]);
  });

  it.each(tables.map((table) => [getTableConfig(table).name, table] as const))(
    "%s matches the database columns, types and nullability",
    async (name, table) => {
      const rows = await database.execute<ColumnRow>(sql`
        select column_name, is_nullable, data_type, udt_name
        from information_schema.columns
        where table_schema = 'public' and table_name = ${name}
      `);
      const actual = Object.fromEntries(
        rows.map((row) => [
          row.column_name,
          {
            type: row.data_type === "USER-DEFINED" ? row.udt_name : row.data_type,
            notNull: row.is_nullable === "NO",
          },
        ]),
      );
      const expected = Object.fromEntries(
        getTableConfig(table).columns.map((column) => [
          column.name,
          {
            type: column.getSQLType(),
            notNull: column.notNull,
          },
        ]),
      );
      expect(expected).toEqual(actual);
    },
  );
});
