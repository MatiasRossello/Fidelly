import type { WalletPlatform } from "../card/card";
import {
  NOTIFICATION_WINDOW_MS,
  NOTIFICATIONS_PER_PASS,
  type NotificationLedger,
  type PassContentSource,
  type PassMessage,
  type PassImageStore,
  type WalletPublisher,
  type WalletPublishError,
} from "../ports/wallet-publisher";
import type { Clock } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import type { CardId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";

export interface SyncCardPassDeps {
  readonly passes: PassContentSource;
  readonly images: PassImageStore;
  /** Platforms whose wallet is updated from the server (Google today; Apple pulls the pass). */
  readonly publishers: readonly WalletPublisher[];
  readonly notifications: NotificationLedger;
  readonly clock: Clock;
}

export type SyncCardPassError = WalletPublishError | DomainError<"card_not_found">;

/**
 * Brings the wallet pass of a card in line with the database (CLAUDE.md §4.3): asynchronous,
 * idempotent (publishing the same content twice changes nothing) and retried by the job.
 * "skipped" when the platform has no server-side publisher.
 */
export async function syncCardPass(
  deps: SyncCardPassDeps,
  input: {
    readonly cardId: CardId;
    readonly platform: WalletPlatform;
    /** The outbox event behind this sync: one notification claim per event. */
    readonly eventId: string;
    /** The change deserves an alert (a stamp, a redemption); design changes and adjustments do not. */
    readonly notify: boolean;
  },
): Promise<Result<"published" | "skipped", SyncCardPassError>> {
  const publisher = deps.publishers.find((candidate) => candidate.platform === input.platform);
  if (publisher === undefined) return ok("skipped");
  const content = await deps.passes.load(input.cardId);
  if (content === null) return err(domainError("card_not_found"));
  const images = await deps.images.urlsFor(content);
  const notify = input.notify && (await withinNotificationLimit(deps, input));
  const published = await publisher.publish({ ...content, images }, { notify });
  return published.ok ? ok("published") : published;
}

/**
 * Puts a campaign message on one card's pass (CLAUDE.md §2.5). It notifies only while the pass has
 * had fewer than 3 notifications in 24 hours (Google); past that the message is added silently.
 * Idempotent: the same claim id and the same message id give the same result on a retry.
 */
export async function deliverCampaignMessage(
  deps: SyncCardPassDeps,
  input: {
    readonly cardId: CardId;
    readonly platform: WalletPlatform;
    /** One per campaign and card: the notification claim of this delivery. */
    readonly claimId: string;
    readonly message: PassMessage;
  },
): Promise<Result<{ readonly notified: boolean } | "skipped", SyncCardPassError>> {
  const publisher = deps.publishers.find((candidate) => candidate.platform === input.platform);
  if (publisher === undefined) return ok("skipped");
  const content = await deps.passes.load(input.cardId);
  if (content === null) return err(domainError("card_not_found"));
  const images = await deps.images.urlsFor(content);
  const notified = await withinNotificationLimit(deps, { ...input, eventId: input.claimId });
  const view = { ...content, images, message: input.message };
  const published = await publisher.publishMessage(view, input.message, { notify: notified });
  return published.ok ? ok({ notified }) : published;
}

/**
 * Google allows 3 notifications per pass every 24 hours (CLAUDE.md §2.5): past that, the pass is
 * still updated, silently. Apple has no such limit; its push is what makes the iPhone refresh.
 */
function withinNotificationLimit(
  deps: SyncCardPassDeps,
  input: { readonly cardId: CardId; readonly platform: WalletPlatform; readonly eventId: string },
): Promise<boolean> {
  if (input.platform === "apple") return Promise.resolve(true);
  return deps.notifications.claim({
    eventId: input.eventId,
    cardId: input.cardId,
    platform: input.platform,
    limit: NOTIFICATIONS_PER_PASS,
    since: new Date(deps.clock.now().getTime() - NOTIFICATION_WINDOW_MS),
  });
}
