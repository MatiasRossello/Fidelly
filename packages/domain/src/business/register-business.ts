import type { BusinessRepository } from "../ports/business-repository";
import type { Clock, IdGenerator } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import { businessIdSchema, eventIdSchema, type UserId } from "../shared/ids";
import type { Locale } from "../shared/locale";
import { err, ok, type Result } from "../shared/result";
import {
  businessCategorySchema,
  businessNameSchema,
  DEFAULT_BIRTHDAY_BENEFIT,
  DEFAULT_BRAND_PRIMARY,
  DEFAULT_BRAND_SECONDARY,
  type Business,
  type BusinessRegistered,
} from "./business";

export interface RegisterBusinessInput {
  readonly userId: UserId;
  readonly emailVerified: boolean;
  readonly businessName: string;
  readonly locale: Locale;
  /** The category picked at sign-up; anything outside the list is stored as null. */
  readonly category?: unknown;
}

export type RegisterBusinessError = DomainError<
  "email_not_verified" | "invalid_business_name" | "already_registered"
>;

export interface RegisterBusinessDeps {
  readonly businesses: BusinessRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

/**
 * Self-service sign-up: creates the business and its owner membership once the
 * owner's email is verified (FASES.md, Fase 0).
 */
export async function registerBusiness(
  deps: RegisterBusinessDeps,
  input: RegisterBusinessInput,
): Promise<Result<Business, RegisterBusinessError>> {
  if (!input.emailVerified) {
    return err(domainError("email_not_verified"));
  }

  const name = businessNameSchema.safeParse(input.businessName);
  if (!name.success) {
    return err(domainError("invalid_business_name"));
  }

  const existing = await deps.businesses.findByMember(input.userId);
  if (existing) {
    return err(domainError("already_registered"));
  }

  const now = deps.clock.now();
  const business: Business = {
    id: businessIdSchema.parse(deps.ids.uuid()),
    name: name.data,
    defaultLocale: input.locale,
    brandPrimary: DEFAULT_BRAND_PRIMARY,
    brandSecondary: DEFAULT_BRAND_SECONDARY,
    contact: { email: null, phone: null, website: null, instagram: null },
    logoPath: null,
    // Waits for the platform to approve it (ADR 0015).
    status: "pending",
    category: businessCategorySchema.safeParse(input.category).data ?? null,
    birthday: DEFAULT_BIRTHDAY_BENEFIT,
    createdAt: now,
  };
  const event: BusinessRegistered = {
    id: eventIdSchema.parse(deps.ids.uuid()),
    type: "BusinessRegistered",
    businessId: business.id,
    occurredAt: now,
    payload: { ownerId: input.userId, name: business.name, defaultLocale: business.defaultLocale },
  };

  const saved = await deps.businesses.registerWithOwner({ business, ownerId: input.userId, event });
  if (!saved.ok) {
    return saved;
  }
  return ok(business);
}
