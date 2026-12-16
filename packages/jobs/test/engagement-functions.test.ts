import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deliveryClaimId } from "../src/functions/engagement";
import { campaignDeliveriesFor, changedBranches, syncEventsFor } from "../src/functions/wallet";

const event = (payload: unknown, type: string) => ({
  id: randomUUID(),
  businessId: randomUUID(),
  type,
  payload,
});

describe("Fase 5 outbox dispatch", () => {
  it("alerts when a birthday benefit arrives and updates silently when it is redeemed", () => {
    const cardId = randomUUID();
    const notifyOf = (type: string) =>
      syncEventsFor([event({ cardId, platform: "google" }, type)])[0]?.data.notify;
    expect(notifyOf("BirthdayBenefitGranted")).toBe(true);
    expect(notifyOf("BirthdayBenefitRedeemed")).toBe(false);
  });

  it("updates every pass of a branch that opened or closed, silently (CLAUDE.md §2.6)", () => {
    const branchId = randomUUID();
    const changed = event({ branchId, published: true }, "BranchPresenceChanged");
    const branchCards = [
      { id: randomUUID(), platform: "google" as const },
      { id: randomUUID(), platform: "apple" as const },
    ];
    expect(changedBranches([changed])).toEqual([branchId]);
    const syncs = syncEventsFor([changed], new Map(), new Map([[branchId, branchCards]]));
    expect(syncs.map((sync) => [sync.data.cardId, sync.data.notify])).toEqual([
      [branchCards[0]?.id, false],
      [branchCards[1]?.id, false],
    ]);
  });

  it("starts one delivery per sent campaign, keyed by the event", () => {
    const campaignId = randomUUID();
    const sent = event({ campaignId }, "CampaignSent");
    expect(campaignDeliveriesFor([sent])).toEqual([
      {
        id: `campaign-deliver-${sent.id}`,
        name: "campaign/deliver",
        data: { campaignId, businessId: sent.businessId },
      },
    ]);
  });
});

describe("deliveryClaimId", () => {
  it("is a stable UUID per campaign and card, so a retried delivery reuses its claim", () => {
    const campaignId = randomUUID();
    const cardId = randomUUID();
    const id = deliveryClaimId(campaignId, cardId);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(deliveryClaimId(campaignId, cardId)).toBe(id);
    expect(deliveryClaimId(campaignId, randomUUID())).not.toBe(id);
  });
});
