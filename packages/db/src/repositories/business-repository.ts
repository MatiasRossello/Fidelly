import "server-only";
import {
  businessIdSchema,
  businessNameSchema,
  domainError,
  err,
  localeSchema,
  ok,
  type Business,
  type BusinessId,
  type BusinessName,
  type BusinessRepository,
  type RegisterWithOwnerError,
  type RegisterWithOwnerInput,
  type Result,
  type UserId,
} from "@fidelly/domain";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { postgresErrorCode, UNIQUE_VIOLATION } from "../postgres-errors";
import { businesses, businessMembers } from "../schema";

const businessColumns = {
  id: businesses.id,
  name: businesses.name,
  defaultLocale: businesses.defaultLocale,
  status: businesses.status,
  createdAt: businesses.createdAt,
};

function toBusiness(row: {
  id: string;
  name: string;
  defaultLocale: string;
  status: Business["status"];
  createdAt: Date;
}): Business {
  return {
    id: businessIdSchema.parse(row.id),
    name: businessNameSchema.parse(row.name),
    defaultLocale: localeSchema.parse(row.defaultLocale),
    status: row.status,
    createdAt: row.createdAt,
  };
}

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

  async findById(id: BusinessId): Promise<Business | null> {
    const [row] = await this.tx
      .select(businessColumns)
      .from(businesses)
      .where(and(eq(businesses.id, id), isNull(businesses.deletedAt)))
      .limit(1);
    return row ? toBusiness(row) : null;
  }

  async findByMember(userId: UserId): Promise<Business | null> {
    const [row] = await this.tx
      .select(businessColumns)
      .from(businesses)
      .innerJoin(businessMembers, eq(businessMembers.businessId, businesses.id))
      .where(and(eq(businessMembers.userId, userId), isNull(businesses.deletedAt)))
      .limit(1);
    return row ? toBusiness(row) : null;
  }

  async rename(id: BusinessId, name: BusinessName): Promise<void> {
    // RLS limits the update to the member's own business; 0 rows means it was not visible.
    const updated = await this.tx
      .update(businesses)
      .set({ name })
      .where(eq(businesses.id, id))
      .returning({ id: businesses.id });
    if (updated.length !== 1) throw new Error("business not visible to the current user");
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
