import "server-only";
import {
  branchIdSchema,
  businessIdSchema,
  type PresenceCandidate,
  type PresenceChange,
} from "@fidelly/domain";
import { and, eq, inArray, isNotNull, isNull, notExists, or, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { campaignAudience } from "../repositories/campaign-repository";
import { hoursOf } from "../repositories/branch-repository";
import {
  branches,
  branchHours,
  branchPresence,
  businesses,
  campaignDeliveries,
  campaigns,
  cards,
  customers,
  outboxEvents,
} from "../schema";
import type { CardToSync } from "./program-cards";

/* Queries of the Fase 5 background jobs, run as service_role (CLAUDE.md §6.2). */

/**
 * Live branches of active businesses, with hours, pin and whether the location is published.
 * Also branches that still have it published after being archived or their business suspended:
 * they come back as not located, so the job takes the location off their passes.
 */
export async function presenceCandidates(tx: Transaction): Promise<PresenceCandidate[]> {
  const rows = await tx
    .select({
      branchId: branches.id,
      businessId: branches.businessId,
      timeZone: branches.timezone,
      latitude: branches.latitude,
      longitude: branches.longitude,
      confirmedAt: branches.locationConfirmedAt,
      published: branchPresence.locationPublished,
      deletedAt: branches.deletedAt,
      businessStatus: businesses.status,
    })
    .from(branches)
    .innerJoin(businesses, eq(businesses.id, branches.businessId))
    .leftJoin(branchPresence, eq(branchPresence.branchId, branches.id))
    .where(
      or(
        and(isNull(branches.deletedAt), eq(businesses.status, "active")),
        eq(branchPresence.locationPublished, true),
      ),
    );
  if (rows.length === 0) return [];
  const hours = await tx
    .select()
    .from(branchHours)
    .where(
      inArray(
        branchHours.branchId,
        rows.map((row) => row.branchId),
      ),
    );
  return rows.map((row) => ({
    branchId: branchIdSchema.parse(row.branchId),
    businessId: businessIdSchema.parse(row.businessId),
    timeZone: row.timeZone,
    hours: hoursOf(hours.filter((hour) => hour.branchId === row.branchId)),
    located:
      row.deletedAt === null &&
      row.businessStatus === "active" &&
      row.latitude !== null &&
      row.longitude !== null &&
      row.confirmedAt !== null,
    published: row.published === true,
  }));
}

/** Records the new presence and a BranchPresenceChanged event per branch, in one transaction. */
export async function applyPresenceChanges(
  tx: Transaction,
  changes: readonly PresenceChange[],
  at: Date,
): Promise<void> {
  for (const change of changes) {
    await tx
      .insert(branchPresence)
      .values({
        branchId: change.branchId,
        businessId: change.businessId,
        locationPublished: change.published,
        changedAt: at,
      })
      .onConflictDoUpdate({
        target: branchPresence.branchId,
        set: { locationPublished: change.published, changedAt: at },
      });
    await tx.insert(outboxEvents).values({
      id: sql`gen_random_uuid()`,
      businessId: change.businessId,
      type: "BranchPresenceChanged",
      payload: { branchId: change.branchId, published: change.published },
      occurredAt: at,
    });
  }
}

/** Live cards of a branch that are in a wallet: their passes gain or lose the location. */
export async function branchCardsInWallets(
  tx: Transaction,
  branchId: string,
): Promise<CardToSync[]> {
  const rows = await tx
    .select({ id: cards.id, platform: cards.platform })
    .from(cards)
    .where(
      and(
        eq(cards.branchId, branchId),
        sql`${cards.status} <> 'voided'`,
        isNotNull(cards.platform),
      ),
    );
  return rows.flatMap((row) => (row.platform ? [{ id: row.id, platform: row.platform }] : []));
}

export interface CampaignToDeliver {
  readonly id: string;
  readonly businessId: string;
  readonly branchId: string;
  readonly tagId: string | null;
  readonly message: string;
  readonly status: "sending" | "sent";
}

export async function campaignToDeliver(
  tx: Transaction,
  campaignId: string,
): Promise<CampaignToDeliver | null> {
  const [row] = await tx
    .select({
      id: campaigns.id,
      businessId: campaigns.businessId,
      branchId: campaigns.branchId,
      tagId: campaigns.tagId,
      message: campaigns.message,
      status: campaigns.status,
    })
    .from(campaigns)
    .where(eq(campaigns.id, campaignId));
  return row ?? null;
}

/**
 * The next cards the campaign has not reached yet, selected again with the consent filter at the
 * moment of sending (CLAUDE.md §2.5): someone who withdrew consent or was erased is left out.
 */
export async function pendingCampaignCards(
  tx: Transaction,
  campaign: CampaignToDeliver,
  limit: number,
): Promise<CardToSync[]> {
  const rows = await tx
    .select({ id: cards.id, platform: cards.platform })
    .from(cards)
    .innerJoin(customers, eq(customers.id, cards.customerId))
    .where(
      and(
        campaignAudience(campaign),
        notExists(
          tx
            .select({ one: sql`1` })
            .from(campaignDeliveries)
            .where(
              and(
                eq(campaignDeliveries.campaignId, campaign.id),
                eq(campaignDeliveries.cardId, cards.id),
              ),
            ),
        ),
      ),
    )
    .orderBy(cards.id)
    .limit(limit);
  return rows.flatMap((row) => (row.platform ? [{ id: row.id, platform: row.platform }] : []));
}

export async function recordCampaignDelivery(
  tx: Transaction,
  delivery: {
    readonly campaignId: string;
    readonly cardId: string;
    readonly businessId: string;
    readonly notified: boolean;
  },
): Promise<void> {
  await tx.insert(campaignDeliveries).values(delivery).onConflictDoNothing();
}

export async function finishCampaign(tx: Transaction, campaignId: string, at: Date) {
  await tx
    .update(campaigns)
    .set({ status: "sent", sentAt: at })
    .where(eq(campaigns.id, campaignId));
}

export interface CampaignSummary {
  readonly id: string;
  readonly branchName: string;
  readonly tagName: string | null;
  readonly message: string;
  readonly recipients: number;
  readonly delivered: number;
  readonly status: "sending" | "sent";
  readonly createdAt: Date;
}

/** Campaign history for the panel (RLS: only the owner's campaigns), newest first. */
export async function listCampaigns(tx: Transaction, businessId: string, limit = 50) {
  const rows = await tx.execute(sql`
    select c.id, b.name as branch_name, t.name as tag_name, c.message, c.recipients, c.status,
      c.created_at,
      (select count(*)::int from public.campaign_deliveries d where d.campaign_id = c.id) as delivered
    from public.campaigns c
    join public.branches b on b.id = c.branch_id
    left join public.tags t on t.id = c.tag_id
    where c.business_id = ${businessId}::uuid
    order by c.created_at desc
    limit ${limit}`);
  return rows.map((row): CampaignSummary => ({
    id: String(row.id),
    branchName: String(row.branch_name),
    tagName: typeof row.tag_name === "string" ? row.tag_name : null,
    message: String(row.message),
    recipients: Number(row.recipients),
    delivered: Number(row.delivered),
    status: row.status === "sent" ? "sent" : "sending",
    createdAt: new Date(String(row.created_at)),
  }));
}
