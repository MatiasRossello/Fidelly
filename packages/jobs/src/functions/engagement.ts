import "server-only";
import { createHash } from "node:crypto";
import {
  DrizzleBirthdayRepository,
  applyPresenceChanges,
  campaignToDeliver,
  finishCampaign,
  pendingCampaignCards,
  presenceCandidates,
  recordCampaignDelivery,
  recordJobFailure,
} from "@fidelly/db";
import { withServiceRole } from "@fidelly/db/admin";
import {
  cardIdSchema,
  deliverCampaignMessage,
  grantBirthdayBenefits,
  presenceChanges,
} from "@fidelly/domain";
import { inngest } from "../client";
import { campaignDeliver, campaignDeliverSchema, outboxPending } from "../events";
import { failureFor, passDeps, type WalletJobDeps } from "./wallet";

/**
 * How often the jobs look at the clock (ADR 0010). The nearby notice can lag opening or closing
 * by up to this much; birthdays are granted on the first run at or after 10:00 local.
 */
export const PROXIMITY_CRON = "*/5 * * * *";
export const BIRTHDAY_CRON = "0 * * * *";
const DELIVERY_BATCH = 50;
const RETRIES = 5;

/** A stable UUID for one (campaign, card) pair: the notification claim survives retries. */
export function deliveryClaimId(campaignId: string, cardId: string): string {
  const hex = createHash("sha256").update(`${campaignId}:${cardId}`).digest("hex");
  // Shaped as a version-4/variant-1 UUID so the uuid column accepts it.
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${((Number.parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

/**
 * Nearby notice only during opening hours (CLAUDE.md §2.6): records which branches opened or
 * closed and leaves a BranchPresenceChanged event; the outbox dispatcher updates their passes.
 */
function proximity(deps: WalletJobDeps) {
  return inngest.createFunction(
    { id: "proximity-hours", triggers: [{ cron: PROXIMITY_CRON }], concurrency: { limit: 1 } },
    async ({ step }) => {
      const changed = await step.run("presence", () =>
        withServiceRole(deps.database, async (tx) => {
          const now = new Date();
          const changes = presenceChanges(await presenceCandidates(tx), now);
          await applyPresenceChanges(tx, changes, now);
          return changes.length;
        }),
      );
      if (changed > 0) await step.sendEvent("dispatch", { name: outboxPending.name, data: {} });
      return { changed };
    },
  );
}

/** Birthday benefits at 10:00 on each branch's clock (CLAUDE.md §2.4). */
function birthdays(deps: WalletJobDeps) {
  return inngest.createFunction(
    { id: "birthday-benefits", triggers: [{ cron: BIRTHDAY_CRON }], concurrency: { limit: 1 } },
    async ({ step }) => {
      const granted = await step.run("grant", () =>
        withServiceRole(deps.database, (tx) =>
          grantBirthdayBenefits({
            birthdays: new DrizzleBirthdayRepository(tx),
            clock: { now: () => new Date() },
          }),
        ),
      );
      if (granted > 0) await step.sendEvent("dispatch", { name: outboxPending.name, data: {} });
      return { granted };
    },
  );
}

/**
 * Campaign delivery in batches (CLAUDE.md §2.5). Each batch is a step: a retry resumes where it
 * stopped, because delivered cards are recorded and skipped. Within Google's 3 notifications per
 * pass in 24 hours the message notifies; past that it is added silently.
 */
function deliverCampaign(deps: WalletJobDeps) {
  const sync = passDeps(deps);
  return inngest.createFunction(
    {
      id: "campaign-deliver",
      triggers: [campaignDeliver],
      concurrency: { limit: 1, key: "event.data.campaignId" },
      retries: RETRIES,
      onFailure: async ({ event, error }) => {
        const original = campaignDeliverSchema.safeParse(event.data.event.data);
        await withServiceRole(deps.database, (tx) =>
          recordJobFailure(tx, {
            businessId: original.success ? original.data.businessId : null,
            job: "campaign/deliver",
            payload: original.success ? original.data : null,
            error: error.message,
            attempts: RETRIES + 1,
          }),
        );
      },
    },
    async ({ event, step }) => {
      let delivered = 0;
      for (let batch = 0; ; batch++) {
        const sent = await step.run(`batch-${String(batch)}`, async () => {
          const campaign = await withServiceRole(deps.database, (tx) =>
            campaignToDeliver(tx, event.data.campaignId),
          );
          if (campaign === null || campaign.status === "sent") return 0;
          const pending = await withServiceRole(deps.database, (tx) =>
            pendingCampaignCards(tx, campaign, DELIVERY_BATCH),
          );
          for (const card of pending) {
            const result = await deliverCampaignMessage(sync, {
              cardId: cardIdSchema.parse(card.id),
              platform: card.platform,
              claimId: deliveryClaimId(campaign.id, card.id),
              message: { id: campaign.id, body: campaign.message },
            });
            if (!result.ok && result.error.code !== "card_not_found") {
              throw failureFor(result.error.code);
            }
            const notified = result.ok && result.value !== "skipped" && result.value.notified;
            await withServiceRole(deps.database, (tx) =>
              recordCampaignDelivery(tx, {
                campaignId: campaign.id,
                cardId: card.id,
                businessId: campaign.businessId,
                notified,
              }),
            );
          }
          if (pending.length === 0) {
            await withServiceRole(deps.database, (tx) =>
              finishCampaign(tx, campaign.id, new Date()),
            );
          }
          return pending.length;
        });
        delivered += sent;
        if (sent === 0) break;
      }
      return { delivered };
    },
  );
}

export function engagementFunctions(deps: WalletJobDeps) {
  return [proximity(deps), birthdays(deps), deliverCampaign(deps)];
}
