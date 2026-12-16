import { z } from "zod";
import type { WalletPlatform } from "../card/card";
import type { CampaignRepository } from "../ports/campaign-repository";
import type { Clock, IdGenerator } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import type { DomainEvent } from "../shared/events";
import {
  branchIdSchema,
  eventIdSchema,
  tagIdSchema,
  type BranchId,
  type BusinessId,
  type CardId,
  type TagId,
} from "../shared/ids";
import { localDateOf, localTimeIn } from "../shared/local-time";
import { err, ok, type Result } from "../shared/result";

/** Longest campaign message (CLAUDE.md §2.5). */
export const CAMPAIGN_MESSAGE_MAX = 150;

export const campaignDraftSchema = z.object({
  branchId: branchIdSchema,
  tagId: tagIdSchema.nullable(),
  message: z.string().trim().min(1).max(CAMPAIGN_MESSAGE_MAX),
});
export type CampaignDraft = z.infer<typeof campaignDraftSchema>;

export interface Campaign {
  readonly id: string;
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly tagId: TagId | null;
  readonly message: string;
  /** Local date of the branch when it was sent: [SUPUESTO] one campaign per branch per day. */
  readonly localDate: string;
  /** Customers with marketing consent it was addressed to, counted when it was sent. */
  readonly recipients: number;
  readonly createdAt: Date;
}

export type CampaignSent = DomainEvent<"CampaignSent", { readonly campaignId: string }>;

export type CampaignError = DomainError<
  "branch_not_found" | "tag_not_found" | "daily_limit" | "no_recipients"
>;

export interface CampaignDeps {
  readonly campaigns: CampaignRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

interface Audience {
  readonly businessId: BusinessId;
  readonly branchId: BranchId;
  readonly tagId: TagId | null;
}

/**
 * How many customers would receive it: only those with marketing consent (§2.5), with a pass in
 * a wallet and, when a tag is chosen, that tag. Erased customers have no consent (§2.7).
 */
export async function countCampaignRecipients(
  deps: Pick<CampaignDeps, "campaigns">,
  audience: Audience,
): Promise<Result<number, CampaignError>> {
  const checked = await checkAudience(deps, audience);
  if (!checked.ok) return checked;
  return ok(await deps.campaigns.countRecipients(audience));
}

async function checkAudience(
  deps: Pick<CampaignDeps, "campaigns">,
  audience: Audience,
): Promise<Result<{ readonly timeZone: string }, CampaignError>> {
  const branch = await deps.campaigns.branchClock(audience.businessId, audience.branchId);
  if (branch === null) return err(domainError("branch_not_found"));
  if (
    audience.tagId !== null &&
    !(await deps.campaigns.tagExists(audience.businessId, audience.tagId))
  ) {
    return err(domainError("tag_not_found"));
  }
  return ok(branch);
}

/**
 * Records the campaign and its CampaignSent outbox event in one transaction; a background job
 * delivers it in batches. [SUPUESTO] at most one per branch per local day (§2.5).
 */
export async function sendCampaign(
  deps: CampaignDeps,
  input: { readonly businessId: BusinessId; readonly draft: CampaignDraft },
): Promise<Result<Campaign, CampaignError>> {
  const audience = { businessId: input.businessId, ...input.draft };
  const checked = await checkAudience(deps, audience);
  if (!checked.ok) return checked;

  const now = deps.clock.now();
  const localDate = localDateOf(localTimeIn(checked.value.timeZone, now));
  if (await deps.campaigns.sentOn(input.draft.branchId, localDate)) {
    return err(domainError("daily_limit"));
  }
  const recipients = await deps.campaigns.countRecipients(audience);
  if (recipients === 0) return err(domainError("no_recipients"));

  const campaign: Campaign = {
    id: deps.ids.uuid(),
    businessId: input.businessId,
    branchId: input.draft.branchId,
    tagId: input.draft.tagId,
    message: input.draft.message,
    localDate,
    recipients,
    createdAt: now,
  };
  const saved = await deps.campaigns.create(campaign, {
    id: eventIdSchema.parse(deps.ids.uuid()),
    type: "CampaignSent",
    businessId: input.businessId,
    occurredAt: now,
    payload: { campaignId: campaign.id },
  });
  return saved ? ok(campaign) : err(domainError("daily_limit"));
}

/** One card a campaign goes to, as the delivery job sees it. */
export interface CampaignDelivery {
  readonly campaignId: string;
  readonly cardId: CardId;
  readonly platform: WalletPlatform;
}
