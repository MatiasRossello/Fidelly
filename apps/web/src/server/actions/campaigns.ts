"use server";

import { DrizzleCampaignRepository } from "@fidelly/db";
import {
  branchIdSchema,
  campaignDraftSchema,
  countCampaignRecipients,
  sendCampaign,
  tagIdSchema,
  type CampaignError,
} from "@fidelly/domain";
import { z } from "zod";
import { nudgeOutbox } from "@/server/outbox";
import { clock, ids } from "@/server/runtime";
import { authedAction } from "@/server/safe-action";

/*
 * Campaigns (CLAUDE.md §2.5, §7 Campañas). Business refusals come back as codes the composer
 * explains (never exceptions), like the scanner's answers.
 */
export type CampaignAnswer =
  | { readonly ok: true; readonly recipients: number }
  | { readonly ok: false; readonly code: CampaignError["code"] };

const audienceInput = z.object({ branchId: branchIdSchema, tagId: tagIdSchema.nullable() });

/** How many customers with marketing consent would receive it. Read only. */
export const countRecipientsAction = authedAction
  .metadata({ action: "campaign.count" })
  .inputSchema(audienceInput)
  .action(async ({ parsedInput, ctx }): Promise<CampaignAnswer> => {
    const result = await countCampaignRecipients(
      { campaigns: new DrizzleCampaignRepository(ctx.tx) },
      { businessId: ctx.business.id, ...parsedInput },
    );
    return result.ok
      ? { ok: true, recipients: result.value }
      : { ok: false, code: result.error.code };
  });

/** Records the campaign; a background job delivers it in batches. */
export const sendCampaignAction = authedAction
  .metadata({ action: "campaign.send", audit: { entity: "campaign" } })
  .inputSchema(campaignDraftSchema)
  .action(async ({ parsedInput, ctx }): Promise<CampaignAnswer> => {
    const result = await sendCampaign(
      { campaigns: new DrizzleCampaignRepository(ctx.tx), clock, ids },
      { businessId: ctx.business.id, draft: parsedInput },
    );
    if (!result.ok) return { ok: false, code: result.error.code };
    const campaign = result.value;
    ctx.recordChange({
      entityId: campaign.id,
      before: null,
      after: {
        branchId: campaign.branchId,
        tagId: campaign.tagId,
        message: campaign.message,
        recipients: campaign.recipients,
      },
    });
    nudgeOutbox("campaign");
    return { ok: true, recipients: campaign.recipients };
  });
