import type { Address, ConfirmedLocation } from "../branch/branch";
import type { Card, WalletPlatform } from "../card/card";
import type { CardId } from "../shared/ids";
import type { Program } from "../program/program";
import type { DomainError } from "../shared/errors";
import type { Result } from "../shared/result";

/** What a wallet pass shows for one card, as stored (CLAUDE.md §4.4, §4.5). */
export interface PassContent {
  readonly card: Pick<Card, "id" | "publicToken" | "stamps" | "cycle" | "status">;
  readonly holderName: string;
  readonly businessName: string;
  readonly program: Program;
  readonly branch: {
    readonly name: string;
    readonly address: Address;
    /**
     * Confirmed pin, only while the branch is open (CLAUDE.md §2.6: the proximity job publishes
     * it at opening and removes it at closing). The notice uses it only when the program enables it.
     */
    readonly location: ConfirmedLocation | null;
  };
  /** Unused, unexpired birthday benefit shown on the pass (§2.4). */
  readonly birthdayBenefit: { readonly text: string; readonly expiresAt: Date } | null;
  /** Latest campaign message delivered to this card (§2.5). */
  readonly message: PassMessage | null;
  /** Storage path of the pass logo (passLogoPath), if any. */
  readonly logoPath: string | null;
}

/** The card design's own logo when the owner uploaded one, else the business logo (§2.2). */
export function passLogoPath(
  program: { readonly images: { readonly logoPath: string | null } },
  businessLogoPath: string | null,
): string | null {
  return program.images.logoPath ?? businessLogoPath;
}

/** PassContent plus the public image URLs Google fetches (Apple embeds the images instead). */
export interface PassView extends PassContent {
  readonly images: {
    readonly logoUrl: string;
    readonly progressUrl: string;
  };
}

/** A campaign message on a pass; the id is the campaign's, so re-sending it changes nothing. */
export interface PassMessage {
  readonly id: string;
  readonly body: string;
}

export type WalletPublishError = DomainError<"wallet_unavailable" | "wallet_rejected">;

export interface PublishOptions {
  /** Ask the wallet to alert the customer (Google: notifyPreference; Apple: the push). */
  readonly notify: boolean;
}

/**
 * One per platform (CLAUDE.md §4.3). Creates or updates the pass of a card; idempotent.
 * "wallet_unavailable" is worth retrying; "wallet_rejected" is not.
 */
export interface WalletPublisher {
  readonly platform: WalletPlatform;
  publish(view: PassView, options: PublishOptions): Promise<Result<void, WalletPublishError>>;
  /**
   * Puts a campaign message on the pass (Google: addMessage, TEXT_AND_NOTIFY or TEXT; Apple: the
   * pass already carries `view.message`, so this is a publish with the push). Idempotent per id.
   */
  publishMessage(
    view: PassView,
    message: PassMessage,
    options: PublishOptions,
  ): Promise<Result<void, WalletPublishError>>;
}

/** Google shows at most 3 notifications per pass every 24 hours (CLAUDE.md §2.5, §4.5). */
export const NOTIFICATIONS_PER_PASS = 3;
export const NOTIFICATION_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Notifications sent per pass. `claim` takes one for this event when fewer than `limit` were sent
 * since `since`; asking again for the same event gives the same answer (retried jobs).
 */
export interface NotificationLedger {
  claim(request: {
    readonly eventId: string;
    readonly cardId: CardId;
    readonly platform: WalletPlatform;
    readonly limit: number;
    readonly since: Date;
  }): Promise<boolean>;
}

/** Reads what a card's pass shows; null when the card does not exist. */
export interface PassContentSource {
  load(cardId: CardId): Promise<PassContent | null>;
}

/** Public URLs of a pass's images (logo, progress strip), stored once per design and count. */
export interface PassImageStore {
  urlsFor(content: PassContent): Promise<PassView["images"]>;
}
