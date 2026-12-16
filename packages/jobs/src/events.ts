import { eventType } from "inngest";
import { z } from "zod";

/** Health check of the whole pipeline: app → Inngest → function → step. */
export const systemPing = eventType("system/ping", {
  schema: z.object({ requestedAt: z.iso.datetime() }),
});

/** Sent after a commit that wrote outbox events, so they leave without waiting for the cron. */
export const outboxPending = eventType("outbox/pending", { schema: z.object({}) });

export const walletSyncCardSchema = z.object({
  eventId: z.uuid(),
  businessId: z.uuid(),
  cardId: z.uuid(),
  platform: z.enum(["apple", "google"]),
  /** Alert the customer (stamp, redemption); within the per-pass limit on Google. */
  notify: z.boolean(),
});

/** Bring one card's wallet pass up to date. */
export const walletSyncCard = eventType("wallet/sync-card", { schema: walletSyncCardSchema });

export const campaignDeliverSchema = z.object({ campaignId: z.uuid(), businessId: z.uuid() });

/** Deliver a campaign to its recipients in batches (CLAUDE.md §2.5). */
export const campaignDeliver = eventType("campaign/deliver", { schema: campaignDeliverSchema });
