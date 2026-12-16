import type { WalletPlatform } from "../card/card";
import type {
  PassContentSource,
  PassImageStore,
  WalletPublisher,
  WalletPublishError,
} from "../ports/wallet-publisher";
import { domainError, type DomainError } from "../shared/errors";
import type { CardId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";

export interface SyncCardPassDeps {
  readonly passes: PassContentSource;
  readonly images: PassImageStore;
  /** Platforms whose wallet is updated from the server (Google today; Apple pulls the pass). */
  readonly publishers: readonly WalletPublisher[];
}

export type SyncCardPassError = WalletPublishError | DomainError<"card_not_found">;

/**
 * Brings the wallet pass of a card in line with the database (CLAUDE.md §4.3): asynchronous,
 * idempotent (publishing the same content twice changes nothing) and retried by the job.
 * "skipped" when the platform has no server-side publisher.
 */
export async function syncCardPass(
  deps: SyncCardPassDeps,
  input: { readonly cardId: CardId; readonly platform: WalletPlatform },
): Promise<Result<"published" | "skipped", SyncCardPassError>> {
  const publisher = deps.publishers.find((candidate) => candidate.platform === input.platform);
  if (publisher === undefined) return ok("skipped");
  const content = await deps.passes.load(input.cardId);
  if (content === null) return err(domainError("card_not_found"));
  const images = await deps.images.urlsFor(content);
  const published = await publisher.publish({ ...content, images });
  return published.ok ? ok("published") : published;
}
