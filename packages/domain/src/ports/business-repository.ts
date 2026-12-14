import type { Business, BusinessRegistered } from "../business/business";
import type { DomainError } from "../shared/errors";
import type { UserId } from "../shared/ids";
import type { Result } from "../shared/result";

export interface RegisterWithOwnerInput {
  readonly business: Business;
  readonly ownerId: UserId;
  readonly event: BusinessRegistered;
}

export type RegisterWithOwnerError = DomainError<"already_registered">;

export interface BusinessRepository {
  /** Business where the user is a member, or null. */
  findByMember(userId: UserId): Promise<Business | null>;
  /**
   * Atomically creates the business, the owner membership, the outbox event and the
   * audit entry. Returns `already_registered` if a concurrent request won the race.
   */
  registerWithOwner(input: RegisterWithOwnerInput): Promise<Result<void, RegisterWithOwnerError>>;
}
