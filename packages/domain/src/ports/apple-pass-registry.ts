import type { BusinessId, CardId } from "../shared/ids";

/** An issued Apple pass (CLAUDE.md §5.1 apple_passes). */
export interface ApplePassRecord {
  readonly cardId: CardId;
  readonly businessId: BusinessId;
  readonly serialNumber: string;
  /** SHA-256 of the pass's authenticationToken. */
  readonly authTokenHash: Uint8Array;
  /** Last change of the pass content. */
  readonly updatedAt: Date;
  readonly voided: boolean;
}

/** Apple passes and the devices registered for their updates (web service v1, CLAUDE.md §4.4). */
export interface ApplePassRegistry {
  findBySerial(serialNumber: string): Promise<ApplePassRecord | null>;
  /** Returns the card's pass, creating it with this serial and token hash if it has none. */
  ensure(pass: Omit<ApplePassRecord, "updatedAt" | "voided">): Promise<ApplePassRecord>;
  register(registration: {
    readonly deviceLibraryId: string;
    readonly serialNumber: string;
    readonly businessId: BusinessId;
    readonly pushToken: string;
  }): Promise<"created" | "updated">;
  /** Removes the registration; returns how many devices still hold the pass. */
  unregister(
    deviceLibraryId: string,
    serialNumber: string,
  ): Promise<{ readonly remaining: number }>;
  /** "Tarjetas borradas" metric: the last device removed the pass (iOS only). */
  markRemovedFromWallet(cardId: CardId, at: Date): Promise<void>;
  /** Serials of the device's passes changed after `since` (all of them when null). */
  serialsUpdatedSince(
    deviceLibraryId: string,
    since: Date | null,
  ): Promise<{ readonly serialNumbers: readonly string[]; readonly lastUpdated: Date | null }>;
  pushTokens(serialNumber: string): Promise<readonly string[]>;
}
