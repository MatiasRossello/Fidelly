import type {
  BirthdayBenefitSettings,
  Business,
  BusinessRegistered,
  BusinessSettings,
} from "../business/business";
import type { DomainError } from "../shared/errors";
import type { BusinessId, UserId } from "../shared/ids";
import type { Result } from "../shared/result";

export interface RegisterWithOwnerInput {
  readonly business: Business;
  readonly ownerId: UserId;
  readonly event: BusinessRegistered;
}

export type RegisterWithOwnerError = DomainError<"already_registered">;

export interface BusinessRepository {
  /** Business by id, or null if it does not exist or the current user cannot see it (RLS). */
  findById(id: BusinessId): Promise<Business | null>;
  /** Business where the user is a member, or null. */
  findByMember(userId: UserId): Promise<Business | null>;
  /**
   * Atomically creates the business, the owner membership, the outbox event and the
   * audit entry. Returns `already_registered` if a concurrent request won the race.
   */
  registerWithOwner(input: RegisterWithOwnerInput): Promise<Result<void, RegisterWithOwnerError>>;
  /** Saves the settings edited in Ajustes → Comercio. */
  updateSettings(id: BusinessId, settings: BusinessSettings): Promise<void>;
  /** Saves the birthday benefit (Ajustes → Comercio → Cumpleaños). */
  updateBirthdayBenefit(id: BusinessId, birthday: BirthdayBenefitSettings): Promise<void>;
  /** Points the business at a stored logo, or removes it. */
  setLogo(id: BusinessId, logoPath: string | null): Promise<void>;
}
