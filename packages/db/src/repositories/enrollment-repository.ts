import "server-only";
import {
  addressSchema,
  branchDetailsSchema,
  branchIdSchema,
  businessIdSchema,
  businessNameSchema,
  hexColorSchema,
  type Enrollment,
  type EnrollmentRepository,
  type JoinCode,
  type SignupBranch,
} from "@fidelly/domain";
import { sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Transaction } from "../client";
import { postgresErrorCode } from "../postgres-errors";
import { programs } from "../schema";
import { toProgram } from "./program-repository";

/** Raised by enroll_customer when the program is no longer active (migration 20261215180000). */
const PROGRAM_UNAVAILABLE = "FL002";

const signupSchema = z.object({
  business: z.object({
    id: z.string(),
    name: z.string(),
    logo_path: z.string().nullable(),
    brand_primary: z.string(),
    brand_secondary: z.string(),
  }),
  branch: z.object({
    id: z.string(),
    business_id: z.string(),
    name: z.string(),
    street: z.string(),
    street_number: z.string(),
    city: z.string(),
    province: z.string(),
    postal_code: z.string(),
    country: z.string(),
  }),
  program: z.record(z.string(), z.unknown()).nullable(),
});

/** A programs row from its JSON form (to_jsonb): column names to Drizzle keys, timestamps to Date. */
function rowFromJson<Table extends PgTable>(
  table: Table,
  json: Record<string, unknown>,
): Table["$inferSelect"] {
  const row: Record<string, unknown> = {};
  for (const column of getTableConfig(table).columns) {
    const key = Object.entries(table).find(([, value]) => value === column)?.[0];
    if (key === undefined) continue;
    const value = json[column.name];
    row[key] =
      typeof value === "string" && column.getSQLType().startsWith("timestamp")
        ? new Date(value)
        : value;
  }
  return row;
}

/**
 * Anonymous sign-up (ADR 0007): runs inside `withAnon`, so it can only call the two security
 * definer functions granted to anon.
 */
export class DrizzleEnrollmentRepository implements EnrollmentRepository {
  constructor(private readonly tx: Transaction) {}

  async findSignupBranch(joinCode: JoinCode): Promise<SignupBranch | null> {
    const rows = await this.tx.execute<{ signup: unknown }>(
      sql`select public.signup_branch(${joinCode}) as signup`,
    );
    const raw = rows[0]?.signup ?? null;
    if (raw === null) return null;
    const signup = signupSchema.parse(raw);
    const { business, branch } = signup;
    return {
      business: {
        id: businessIdSchema.parse(business.id),
        name: businessNameSchema.parse(business.name),
        logoPath: business.logo_path,
        brandPrimary: hexColorSchema.parse(business.brand_primary),
        brandSecondary: hexColorSchema.parse(business.brand_secondary),
      },
      branch: {
        id: branchIdSchema.parse(branch.id),
        businessId: businessIdSchema.parse(branch.business_id),
        name: branchDetailsSchema.shape.name.parse(branch.name),
        address: addressSchema.parse({
          street: branch.street,
          number: branch.street_number,
          city: branch.city,
          province: branch.province,
          postalCode: branch.postal_code,
          country: branch.country,
        }),
      },
      program: signup.program === null ? null : toProgram(rowFromJson(programs, signup.program)),
    };
  }

  async enroll({
    customer,
    card,
    event,
  }: Enrollment): Promise<"issued" | "existing" | "program_unavailable"> {
    try {
      // Savepoint: an error raised by the function leaves the outer transaction usable.
      const rows = await this.tx.transaction((savepoint) =>
        savepoint.execute<{ outcome: "issued" | "existing" }>(sql`
        select public.enroll_customer(
          ${customer.branchId}, ${card.programId}, ${customer.id}, ${customer.firstName},
          ${customer.lastName}, ${customer.email}, ${customer.birthDate}::date,
          ${customer.privacyTextVersion}, ${customer.marketingTextVersion}, ${card.id},
          ${card.publicToken}, ${card.platform}::public.wallet_platform, ${event.id},
          ${JSON.stringify(event.payload)}::jsonb, ${event.occurredAt.toISOString()}::timestamptz
        ) as outcome
      `),
      );
      return rows[0]?.outcome === "issued" ? "issued" : "existing";
    } catch (error) {
      if (postgresErrorCode(error) === PROGRAM_UNAVAILABLE) return "program_unavailable";
      throw error;
    }
  }
}
