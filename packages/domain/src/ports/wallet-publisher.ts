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
    /** Confirmed pin; the proximity notice uses it only when the program enables it. */
    readonly location: ConfirmedLocation | null;
  };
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

export type WalletPublishError = DomainError<"wallet_unavailable" | "wallet_rejected">;

/**
 * One per platform (CLAUDE.md §4.3). Creates or updates the pass of a card; idempotent.
 * "wallet_unavailable" is worth retrying; "wallet_rejected" is not.
 */
export interface WalletPublisher {
  readonly platform: WalletPlatform;
  publish(view: PassView): Promise<Result<void, WalletPublishError>>;
}

/** Reads what a card's pass shows; null when the card does not exist. */
export interface PassContentSource {
  load(cardId: CardId): Promise<PassContent | null>;
}

/** Public URLs of a pass's images (logo, progress strip), stored once per design and count. */
export interface PassImageStore {
  urlsFor(content: PassContent): Promise<PassView["images"]>;
}
