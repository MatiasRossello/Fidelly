import "server-only";
import {
  addressSchema,
  cardIdSchema,
  cardStatuses,
  passLogoPath,
  publicTokenSchema,
  type CardId,
  type PassContent,
  type PassContentSource,
} from "@fidelly/domain";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Transaction } from "../client";
import { toProgram } from "../repositories/program-repository";
import {
  birthdayBenefits,
  branches,
  branchPresence,
  businesses,
  campaignDeliveries,
  campaigns,
  cards,
  customers,
  programs,
} from "../schema";

const statusSchema = z.enum(cardStatuses);

/** What a card's pass shows: card, holder, business brand, program and branch (one query). */
export class DrizzlePassContentSource implements PassContentSource {
  constructor(private readonly tx: Transaction) {}

  async load(cardId: CardId): Promise<PassContent | null> {
    const [row] = await this.tx
      .select({
        card: cards,
        customer: customers,
        program: programs,
        branch: branches,
        business: businesses,
        published: branchPresence.locationPublished,
      })
      .from(cards)
      .innerJoin(customers, eq(customers.id, cards.customerId))
      .innerJoin(programs, eq(programs.id, cards.programId))
      .innerJoin(branches, eq(branches.id, cards.branchId))
      .innerJoin(businesses, eq(businesses.id, cards.businessId))
      .leftJoin(branchPresence, eq(branchPresence.branchId, cards.branchId))
      .where(eq(cards.id, cardId));
    if (!row) return null;
    const { card, customer, program, branch, business } = row;
    // The location rides on the pass only while the proximity job has it published (§2.6).
    const located =
      row.published === true &&
      branch.latitude !== null &&
      branch.longitude !== null &&
      branch.locationConfirmedAt !== null;
    const [benefit] = await this.tx
      .select({ text: birthdayBenefits.benefitText, expiresAt: birthdayBenefits.expiresAt })
      .from(birthdayBenefits)
      .where(
        and(
          eq(birthdayBenefits.cardId, card.id),
          isNull(birthdayBenefits.redeemedAt),
          gt(birthdayBenefits.expiresAt, sql`now()`),
        ),
      )
      .orderBy(desc(birthdayBenefits.grantedAt))
      .limit(1);
    const [message] = await this.tx
      .select({ id: campaigns.id, body: campaigns.message })
      .from(campaignDeliveries)
      .innerJoin(campaigns, eq(campaigns.id, campaignDeliveries.campaignId))
      .where(eq(campaignDeliveries.cardId, card.id))
      .orderBy(desc(campaignDeliveries.deliveredAt))
      .limit(1);
    const passProgram = toProgram(program);
    return {
      card: {
        id: cardIdSchema.parse(card.id),
        publicToken: publicTokenSchema.parse(card.publicToken),
        stamps: card.stamps,
        cycle: card.cycle,
        status: statusSchema.parse(card.status),
      },
      // Erased customers keep no name (CLAUDE.md §2.7); their pass is voided anyway.
      holderName: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
      businessName: business.name,
      logoPath: passLogoPath(passProgram, business.logoPath),
      program: passProgram,
      branch: {
        name: branch.name,
        address: addressSchema.parse({
          street: branch.street,
          number: branch.streetNumber,
          city: branch.city,
          province: branch.province,
          postalCode: branch.postalCode,
          country: branch.country,
        }),
        location: located
          ? {
              latitude: branch.latitude ?? 0,
              longitude: branch.longitude ?? 0,
              confirmedAt: branch.locationConfirmedAt ?? new Date(0),
            }
          : null,
      },
      birthdayBenefit: benefit ?? null,
      message: message ?? null,
    };
  }
}
