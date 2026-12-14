import "server-only";
import {
  businessIdSchema,
  businessNameSchema,
  domainError,
  err,
  localeSchema,
  ok,
  type Business,
  type BusinessRepository,
  type RegisterWithOwnerError,
  type RegisterWithOwnerInput,
  type Result,
  type UserId,
} from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { postgresErrorCode, UNIQUE_VIOLATION } from "../postgres-errors";
import { businesses, businessMembers } from "../schema";

export interface RequestMetadata {
  readonly ip: string | null;
  readonly userAgent: string | null;
}

/** BusinessRepository over a transaction opened with `withRls`. */
export class DrizzleBusinessRepository implements BusinessRepository {
  constructor(
    private readonly tx: Transaction,
    private readonly request: RequestMetadata,
  ) {}

  async findByMember(userId: UserId): Promise<Business | null> {
    const [row] = await this.tx
      .select({
        id: businesses.id,
        name: businesses.name,
        defaultLocale: businesses.defaultLocale,
        status: businesses.status,
        createdAt: businesses.createdAt,
      })
      .from(businesses)
      .innerJoin(businessMembers, eq(businessMembers.businessId, businesses.id))
      .where(eq(businessMembers.userId, userId))
      .limit(1);
    if (!row) return null;
    return {
      id: businessIdSchema.parse(row.id),
      name: businessNameSchema.parse(row.name),
      defaultLocale: localeSchema.parse(row.defaultLocale),
      status: row.status,
      createdAt: row.createdAt,
    };
  }

  async registerWithOwner(
    input: RegisterWithOwnerInput,
  ): Promise<Result<void, RegisterWithOwnerError>> {
    const { business, event } = input;
    try {
      await this.tx.execute(sql`
        select public.register_business(
          ${business.id}::uuid,
          ${business.name},
          ${business.defaultLocale},
          ${event.id}::uuid,
          ${JSON.stringify(event.payload)}::jsonb,
          ${event.occurredAt.toISOString()}::timestamptz,
          ${this.request.ip}::inet,
          ${this.request.userAgent}
        )
      `);
      return ok(undefined);
    } catch (error) {
      if (postgresErrorCode(error) === UNIQUE_VIOLATION) {
        return err(domainError("already_registered"));
      }
      throw error;
    }
  }
}
