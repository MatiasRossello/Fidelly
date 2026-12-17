import "server-only";
import {
  birthdayBenefitSchema,
  businessCategorySchema,
  businessIdSchema,
  businessNameSchema,
  domainError,
  hexColorSchema,
  err,
  localeSchema,
  ok,
  type BirthdayBenefitSettings,
  type Business,
  type BusinessId,
  type BusinessSettings,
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
  category: businesses.category,
  status: businesses.status,
  logoPath: businesses.logoPath,
  brandPrimary: businesses.brandPrimary,
  brandSecondary: businesses.brandSecondary,
  contactEmail: businesses.contactEmail,
  contactPhone: businesses.contactPhone,
  websiteUrl: businesses.websiteUrl,
  instagram: businesses.instagram,
  birthdayEnabled: businesses.birthdayEnabled,
  birthdayText: businesses.birthdayText,
  birthdayValidDays: businesses.birthdayValidDays,
  createdAt: businesses.createdAt,
};

type BusinessRow = Pick<typeof businesses.$inferSelect, keyof typeof businessColumns>;

function toBusiness(row: BusinessRow): Business {
  return {
    id: businessIdSchema.parse(row.id),
    name: businessNameSchema.parse(row.name),
    defaultLocale: localeSchema.parse(row.defaultLocale),
    status: row.status,
    category: businessCategorySchema.nullable().parse(row.category),
    logoPath: row.logoPath,
    brandPrimary: hexColorSchema.parse(row.brandPrimary),
    brandSecondary: hexColorSchema.parse(row.brandSecondary),
    contact: {
      email: row.contactEmail,
      phone: row.contactPhone,
      website: row.websiteUrl,
      instagram: row.instagram,
    },
    birthday: birthdayBenefitSchema.parse({
      enabled: row.birthdayEnabled,
      text: row.birthdayText,
      validDays: row.birthdayValidDays,
    }),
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

  async updateSettings(id: BusinessId, settings: BusinessSettings): Promise<void> {
    await this.updateOwn(id, {
      name: settings.name,
      defaultLocale: settings.defaultLocale,
      brandPrimary: settings.brandPrimary,
      brandSecondary: settings.brandSecondary,
      contactEmail: settings.contact.email,
      contactPhone: settings.contact.phone,
      websiteUrl: settings.contact.website,
      instagram: settings.contact.instagram,
    });
  }

  async updateBirthdayBenefit(id: BusinessId, birthday: BirthdayBenefitSettings): Promise<void> {
    await this.updateOwn(id, {
      birthdayEnabled: birthday.enabled,
      birthdayText: birthday.text,
      birthdayValidDays: birthday.validDays,
    });
  }

  async setLogo(id: BusinessId, logoPath: string | null): Promise<void> {
    await this.updateOwn(id, { logoPath });
  }

  /** RLS limits updates to the member's own business; 0 rows means it was not visible. */
  private async updateOwn(id: BusinessId, values: Partial<typeof businesses.$inferInsert>) {
    const updated = await this.tx
      .update(businesses)
      .set(values)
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
          ${business.category},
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
