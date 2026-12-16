import { z } from "zod";
import type { DomainEvent } from "../shared/events";
import type { BranchId, BusinessId, CardId, CustomerId, ProgramId } from "../shared/ids";

export const cardStatuses = ["in_progress", "reward_available", "voided"] as const;
export type CardStatus = (typeof cardStatuses)[number];

export const walletPlatforms = ["apple", "google"] as const;
export type WalletPlatform = (typeof walletPlatforms)[number];

/** Random bytes behind a card's public token (the value in the pass QR, CLAUDE.md §5.2). */
export const PUBLIC_TOKEN_BYTES = 32;

/** Opaque token in the pass QR: 32 random bytes in base64url. Never the internal id. */
export const publicTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/)
  .brand<"PublicToken">();
export type PublicToken = z.infer<typeof publicTokenSchema>;

/** One customer in one program (CLAUDE.md §2.3). Stamps are valid only in its branch. */
export interface Card {
  readonly id: CardId;
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly programId: ProgramId;
  readonly customerId: CustomerId;
  readonly publicToken: PublicToken;
  readonly stamps: number;
  readonly cycle: number;
  readonly status: CardStatus;
  /** Wallet the customer was offered at sign-up; null on a computer. */
  readonly platform: WalletPlatform | null;
  readonly createdAt: Date;
}

/** A new card: the sync job creates its pass in the wallets (CLAUDE.md §4.3). */
export type CardIssued = DomainEvent<
  "CardIssued",
  {
    readonly cardId: CardId;
    readonly programId: ProgramId;
    readonly branchId: BranchId;
    readonly platform: WalletPlatform | null;
  }
>;

/** Progress shown on the pass, e.g. "7/10" (CLAUDE.md §4.4, §4.5). */
export function progressText(stamps: number, stampsRequired: number): string {
  return `${String(stamps)}/${String(stampsRequired)}`;
}
