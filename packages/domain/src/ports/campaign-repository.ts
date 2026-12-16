import type { Campaign, CampaignSent } from "../campaign/campaign";
import type { BranchId, BusinessId, TagId } from "../shared/ids";

/** Campaigns from the panel (CLAUDE.md §2.5), inside the owner's RLS transaction. */
export interface CampaignRepository {
  /** The branch's time zone, or null when it is not one of the business's active branches. */
  branchClock(
    businessId: BusinessId,
    branchId: BranchId,
  ): Promise<{ readonly timeZone: string } | null>;
  tagExists(businessId: BusinessId, tagId: TagId): Promise<boolean>;
  /**
   * Cards of the branch, not voided and in a wallet, whose customer gave marketing consent and,
   * when a tag is given, has that tag.
   */
  countRecipients(audience: {
    readonly businessId: BusinessId;
    readonly branchId: BranchId;
    readonly tagId: TagId | null;
  }): Promise<number>;
  sentOn(branchId: BranchId, localDate: string): Promise<boolean>;
  /** Inserts the campaign and its outbox event; false when the branch already has one that day. */
  create(campaign: Campaign, outbox: CampaignSent): Promise<boolean>;
}
