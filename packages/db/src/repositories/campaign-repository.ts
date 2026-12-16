import "server-only";
import type {
  BranchId,
  BusinessId,
  Campaign,
  CampaignRepository,
  CampaignSent,
  TagId,
} from "@fidelly/domain";
import { and, count, eq, isNotNull, isNull, ne, sql, type SQL } from "drizzle-orm";
import type { Transaction } from "../client";
import { postgresErrorCode, UNIQUE_VIOLATION } from "../postgres-errors";
import { branches, campaigns, cards, customers, outboxEvents, tags } from "../schema";

export interface CampaignAudience {
  readonly businessId: BusinessId | string;
  readonly branchId: BranchId | string;
  readonly tagId: TagId | string | null;
}

/**
 * Who a campaign reaches (CLAUDE.md §2.5): live cards of the branch that are in a wallet, whose
 * customer gave marketing consent and was not erased (§2.7) and, if a tag is chosen, has it.
 * Shared by the panel's count and the delivery job, so both always agree.
 */
export function campaignAudience(audience: CampaignAudience): SQL | undefined {
  return and(
    eq(cards.businessId, audience.businessId),
    eq(cards.branchId, audience.branchId),
    ne(cards.status, "voided"),
    isNotNull(cards.platform),
    isNotNull(customers.marketingConsentAt),
    isNull(customers.erasedAt),
    audience.tagId === null
      ? undefined
      : sql`exists (select 1 from public.customer_tags ct
          where ct.customer_id = ${customers.id} and ct.tag_id = ${audience.tagId}::uuid)`,
  );
}

/** Campaigns from the panel, inside the owner's RLS transaction. */
export class DrizzleCampaignRepository implements CampaignRepository {
  constructor(private readonly tx: Transaction) {}

  async branchClock(businessId: BusinessId, branchId: BranchId) {
    const [row] = await this.tx
      .select({ timeZone: branches.timezone })
      .from(branches)
      .where(
        and(
          eq(branches.id, branchId),
          eq(branches.businessId, businessId),
          isNull(branches.deletedAt),
        ),
      );
    return row ?? null;
  }

  async tagExists(businessId: BusinessId, tagId: TagId): Promise<boolean> {
    const [row] = await this.tx
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.id, tagId), eq(tags.businessId, businessId)));
    return row !== undefined;
  }

  async countRecipients(audience: CampaignAudience): Promise<number> {
    const [row] = await this.tx
      .select({ recipients: count() })
      .from(cards)
      .innerJoin(customers, eq(customers.id, cards.customerId))
      .where(campaignAudience(audience));
    return row?.recipients ?? 0;
  }

  async sentOn(branchId: BranchId, localDate: string): Promise<boolean> {
    const [row] = await this.tx
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(and(eq(campaigns.branchId, branchId), eq(campaigns.localDate, localDate)));
    return row !== undefined;
  }

  async create(campaign: Campaign, outbox: CampaignSent): Promise<boolean> {
    try {
      await this.tx.transaction(async (savepoint) => {
        await savepoint.insert(campaigns).values({
          id: campaign.id,
          businessId: campaign.businessId,
          branchId: campaign.branchId,
          tagId: campaign.tagId,
          message: campaign.message,
          localDate: campaign.localDate,
          recipients: campaign.recipients,
        });
        await savepoint.insert(outboxEvents).values({
          id: outbox.id,
          businessId: outbox.businessId,
          type: outbox.type,
          payload: outbox.payload,
          occurredAt: outbox.occurredAt,
        });
      });
      return true;
    } catch (error) {
      if (postgresErrorCode(error) === UNIQUE_VIOLATION) return false;
      throw error;
    }
  }
}
