import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  branchIdSchema,
  businessIdSchema,
  campaignDraftSchema,
  countCampaignRecipients,
  sendCampaign,
  tagIdSchema,
  type BranchId,
  type BusinessId,
  type Campaign,
  type CampaignDeps,
  type CampaignRepository,
  type CampaignSent,
  type TagId,
} from "../src";

const businessId = businessIdSchema.parse(randomUUID());
const branchId = branchIdSchema.parse(randomUUID());
const tagId = tagIdSchema.parse(randomUUID());

class InMemoryCampaigns implements CampaignRepository {
  recipients = 4;
  readonly saved: { campaign: Campaign; outbox: CampaignSent }[] = [];
  readonly counted: unknown[] = [];

  branchClock(business: BusinessId, branch: BranchId) {
    const known = business === businessId && branch === branchId;
    return Promise.resolve(known ? { timeZone: "America/Argentina/Buenos_Aires" } : null);
  }
  tagExists(_business: BusinessId, tag: TagId) {
    return Promise.resolve(tag === tagId);
  }
  countRecipients(audience: unknown) {
    this.counted.push(audience);
    return Promise.resolve(this.recipients);
  }
  sentOn(branch: BranchId, localDate: string) {
    return Promise.resolve(
      this.saved.some((s) => s.campaign.branchId === branch && s.campaign.localDate === localDate),
    );
  }
  create(campaign: Campaign, outbox: CampaignSent) {
    this.saved.push({ campaign, outbox });
    return Promise.resolve(true);
  }
}

let now: Date;
let campaigns: InMemoryCampaigns;
let deps: CampaignDeps;
const draft = (message = "2x1 en cafés este viernes", tag: TagId | null = null) => ({
  businessId,
  draft: campaignDraftSchema.parse({ branchId, tagId: tag, message }),
});

beforeEach(() => {
  now = new Date("2026-12-16T15:00:00.000Z");
  campaigns = new InMemoryCampaigns();
  deps = { campaigns, clock: { now: () => now }, ids: { uuid: () => randomUUID() } };
});

describe("campaignDraftSchema", () => {
  it("accepts up to 150 characters and refuses empty or longer messages", () => {
    const base = { branchId, tagId: null };
    expect(campaignDraftSchema.safeParse({ ...base, message: "a".repeat(150) }).success).toBe(true);
    expect(campaignDraftSchema.safeParse({ ...base, message: "a".repeat(151) }).success).toBe(
      false,
    );
    expect(campaignDraftSchema.safeParse({ ...base, message: "   " }).success).toBe(false);
  });
});

describe("sendCampaign", () => {
  it("records the campaign with its local date, recipients and outbox event", async () => {
    const result = await sendCampaign(deps, draft());
    expect(result).toMatchObject({ ok: true, value: { localDate: "2026-12-16", recipients: 4 } });
    expect(campaigns.saved[0]?.outbox).toMatchObject({
      type: "CampaignSent",
      payload: { campaignId: campaigns.saved[0]?.campaign.id },
    });
  });

  it("allows one campaign per branch per local day", async () => {
    expect((await sendCampaign(deps, draft())).ok).toBe(true);
    expect(await sendCampaign(deps, draft("otra"))).toEqual({
      ok: false,
      error: { code: "daily_limit" },
    });
    // 00:30 of the next local day (03:30 UTC).
    now = new Date("2026-12-17T03:30:00.000Z");
    expect((await sendCampaign(deps, draft("mañana"))).ok).toBe(true);
  });

  it("refuses when nobody with consent would receive it", async () => {
    campaigns.recipients = 0;
    expect(await sendCampaign(deps, draft())).toEqual({
      ok: false,
      error: { code: "no_recipients" },
    });
    expect(campaigns.saved).toHaveLength(0);
  });

  it("refuses another business's branch and unknown tags", async () => {
    const other = { ...draft(), businessId: businessIdSchema.parse(randomUUID()) };
    expect(await sendCampaign(deps, other)).toEqual({
      ok: false,
      error: { code: "branch_not_found" },
    });
    const unknownTag = draft("hola", tagIdSchema.parse(randomUUID()));
    expect(await sendCampaign(deps, unknownTag)).toEqual({
      ok: false,
      error: { code: "tag_not_found" },
    });
  });
});

describe("countCampaignRecipients", () => {
  it("counts with the chosen tag", async () => {
    expect(await countCampaignRecipients(deps, { businessId, branchId, tagId })).toEqual({
      ok: true,
      value: 4,
    });
    expect(campaigns.counted).toEqual([{ businessId, branchId, tagId }]);
  });
});
