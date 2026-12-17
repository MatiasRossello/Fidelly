import type { Card, PublicToken } from "../card/card";
import type { Milestone } from "../program/program";
import type { BirthdayBenefitRedeemed } from "../birthday/birthday";
import type { RewardRedeemed, StampAdded, StampEvent, StampsAdjusted } from "../card/stamps";
import type { BusinessId, CardId } from "../shared/ids";

/** A card ready to be changed, locked until the transaction ends, with what the rules need. */
export interface StampTarget {
  readonly card: Card;
  readonly lastStampAt: Date | null;
  readonly program: {
    readonly name: string;
    readonly stampsRequired: number;
    readonly rewardDescription: string;
    readonly minMinutesBetweenStamps: number;
    /** Partial rewards along the card (ADR 0011). */
    readonly milestones: readonly Milestone[];
  };
  /** First name only: what the counter needs to greet the customer. */
  readonly customerFirstName: string;
  /** The card's birthday benefit that is still unused and unexpired, if any (CLAUDE.md §2.4). */
  readonly birthdayBenefit: AvailableBirthdayBenefit | null;
}

export interface AvailableBirthdayBenefit {
  readonly id: string;
  readonly text: string;
  readonly expiresAt: Date;
}

/** What one idempotency key already did (a double tap answers with the same result). */
export interface RecordedOperation {
  readonly kind: StampEvent["kind"] | "birthday";
  readonly cardId: CardId;
}

export interface StampChange {
  readonly card: Card;
  readonly stampEvent: StampEvent;
  readonly outbox: StampAdded | RewardRedeemed | StampsAdjusted;
}

export interface BirthdayRedemption {
  readonly benefitId: string;
  readonly businessId: BusinessId;
  readonly idempotencyKey: string;
  readonly redeemedAt: Date;
  readonly outbox: BirthdayBenefitRedeemed;
}

/**
 * Stamps, redemptions and adjustments (CLAUDE.md §2.3). `lock*` take a row lock on the card
 * (one operation at a time per card); `save` writes the new card state, the history row and the
 * outbox event in the same transaction.
 */
export interface StampRepository {
  lockByToken(businessId: BusinessId, token: PublicToken): Promise<StampTarget | null>;
  lockById(businessId: BusinessId, cardId: CardId): Promise<StampTarget | null>;
  /** What this key already did: a stamp operation or a birthday redemption. */
  findOperation(businessId: BusinessId, idempotencyKey: string): Promise<RecordedOperation | null>;
  save(change: StampChange): Promise<void>;
  /**
   * Marks the benefit used, only if it still is unused (one redemption, whatever the app does),
   * and writes the outbox event. Returns false when it was already used.
   */
  redeemBirthday(redemption: BirthdayRedemption): Promise<boolean>;
  /** The wallet the card now lives in (reissued on another phone). */
  changePlatform(card: Card): Promise<void>;
}
