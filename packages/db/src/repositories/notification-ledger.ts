import "server-only";
import type { NotificationLedger } from "@fidelly/domain";
import { and, count, eq, gt, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { cards, passNotifications } from "../schema";

/**
 * Notification counter per pass (CLAUDE.md §2.5), written by the jobs (service_role). A
 * transaction-scoped advisory lock on the card makes concurrent syncs count one at a time, so
 * the limit holds even when two stamps are synced together.
 */
export class DrizzleNotificationLedger implements NotificationLedger {
  constructor(private readonly tx: Transaction) {}

  async claim(request: Parameters<NotificationLedger["claim"]>[0]): Promise<boolean> {
    await this.tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${request.cardId}, 0))`,
    );
    const [already] = await this.tx
      .select({ eventId: passNotifications.eventId })
      .from(passNotifications)
      .where(eq(passNotifications.eventId, request.eventId));
    if (already !== undefined) return true;

    const [recent] = await this.tx
      .select({ sent: count() })
      .from(passNotifications)
      .where(
        and(
          eq(passNotifications.cardId, request.cardId),
          gt(passNotifications.sentAt, request.since),
        ),
      );
    if ((recent?.sent ?? 0) >= request.limit) return false;

    const [card] = await this.tx
      .select({ businessId: cards.businessId })
      .from(cards)
      .where(eq(cards.id, request.cardId));
    if (card === undefined) return false;
    await this.tx.insert(passNotifications).values({
      eventId: request.eventId,
      businessId: card.businessId,
      cardId: request.cardId,
      platform: request.platform,
    });
    return true;
  }
}
