import "server-only";
import {
  milestoneListSchema,
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  customerIdSchema,
  programIdSchema,
  publicTokenSchema,
  type BirthdayRedemption,
  type BusinessId,
  type Card,
  type CardId,
  type PublicToken,
  type RecordedOperation,
  type StampChange,
  type StampRepository,
  type StampTarget,
} from "@fidelly/domain";
import { and, desc, eq, gt, isNull, sql, type SQL } from "drizzle-orm";
import type { Transaction } from "../client";
import {
  birthdayBenefits,
  cards,
  customers,
  outboxEvents,
  programs,
  redemptions,
  stampEvents,
} from "../schema";

type CardRow = typeof cards.$inferSelect;

export function toCard(row: CardRow): Card {
  return {
    id: cardIdSchema.parse(row.id),
    businessId: businessIdSchema.parse(row.businessId),
    branchId: branchIdSchema.parse(row.branchId),
    programId: programIdSchema.parse(row.programId),
    customerId: customerIdSchema.parse(row.customerId),
    publicToken: publicTokenSchema.parse(row.publicToken),
    stamps: row.stamps,
    cycle: row.cycle,
    status: row.status,
    platform: row.platform,
    createdAt: row.createdAt,
  };
}

/**
 * Stamps under the owner's RLS transaction (CLAUDE.md §6.2): a card of another business is
 * simply not found. The card row is locked (FOR UPDATE) until the action's transaction ends,
 * so two operations on one card run one after the other.
 */
export class DrizzleStampRepository implements StampRepository {
  constructor(private readonly tx: Transaction) {}

  lockByToken(businessId: BusinessId, token: PublicToken): Promise<StampTarget | null> {
    return this.lock(and(eq(cards.businessId, businessId), eq(cards.publicToken, token)));
  }

  lockById(businessId: BusinessId, cardId: CardId): Promise<StampTarget | null> {
    return this.lock(and(eq(cards.businessId, businessId), eq(cards.id, cardId)));
  }

  async findOperation(
    businessId: BusinessId,
    idempotencyKey: string,
  ): Promise<RecordedOperation | null> {
    const [row] = await this.tx
      .select({ kind: stampEvents.kind, cardId: stampEvents.cardId })
      .from(stampEvents)
      .where(
        and(eq(stampEvents.businessId, businessId), eq(stampEvents.idempotencyKey, idempotencyKey)),
      );
    if (row !== undefined) return { kind: row.kind, cardId: cardIdSchema.parse(row.cardId) };
    const [birthday] = await this.tx
      .select({ cardId: birthdayBenefits.cardId })
      .from(birthdayBenefits)
      .where(
        and(
          eq(birthdayBenefits.businessId, businessId),
          eq(birthdayBenefits.redeemKey, idempotencyKey),
        ),
      );
    return birthday === undefined
      ? null
      : { kind: "birthday", cardId: cardIdSchema.parse(birthday.cardId) };
  }

  async redeemBirthday({
    benefitId,
    businessId,
    idempotencyKey,
    outbox,
  }: BirthdayRedemption): Promise<boolean> {
    // RLS lets the update through only while the benefit is unused; the date is the database's.
    const updated = await this.tx
      .update(birthdayBenefits)
      .set({ redeemKey: idempotencyKey })
      .where(
        and(
          eq(birthdayBenefits.id, benefitId),
          eq(birthdayBenefits.businessId, businessId),
          isNull(birthdayBenefits.redeemedAt),
        ),
      )
      .returning({ id: birthdayBenefits.id });
    if (updated.length !== 1) return false;
    await this.tx.insert(outboxEvents).values({
      id: outbox.id,
      businessId: outbox.businessId,
      type: outbox.type,
      payload: outbox.payload,
      occurredAt: outbox.occurredAt,
    });
    return true;
  }

  async save({ card, stampEvent, outbox }: StampChange): Promise<void> {
    const updated = await this.tx
      .update(cards)
      .set({ stamps: card.stamps, cycle: card.cycle, status: card.status })
      .where(and(eq(cards.id, card.id), eq(cards.businessId, card.businessId)))
      .returning({ id: cards.id });
    if (updated.length !== 1) throw new Error("card not visible to the current user");
    // created_at is the database's clock (column grant): the panel cannot backdate history.
    await this.tx.insert(stampEvents).values({
      id: stampEvent.id,
      businessId: stampEvent.businessId,
      cardId: stampEvent.cardId,
      cycle: stampEvent.cycle,
      delta: stampEvent.delta,
      kind: stampEvent.kind,
      reason: stampEvent.reason,
      idempotencyKey: stampEvent.idempotencyKey,
    });
    if (stampEvent.kind === "redeem") {
      await this.tx.insert(redemptions).values({
        stampEventId: stampEvent.id,
        businessId: stampEvent.businessId,
        cardId: stampEvent.cardId,
        cycle: stampEvent.cycle,
      });
    }
    await this.tx.insert(outboxEvents).values({
      id: outbox.id,
      businessId: outbox.businessId,
      type: outbox.type,
      payload: outbox.payload,
      occurredAt: outbox.occurredAt,
    });
  }

  async changePlatform(card: Card): Promise<void> {
    const updated = await this.tx
      .update(cards)
      .set({ platform: card.platform })
      .where(and(eq(cards.id, card.id), eq(cards.businessId, card.businessId)))
      .returning({ id: cards.id });
    if (updated.length !== 1) throw new Error("card not visible to the current user");
  }

  private async lock(where: SQL | undefined): Promise<StampTarget | null> {
    const [row] = await this.tx
      .select({
        card: cards,
        programName: programs.name,
        stampsRequired: programs.stampsRequired,
        rewardDescription: programs.rewardDescription,
        minMinutesBetweenStamps: programs.minMinutesBetweenStamps,
        milestones: programs.milestones,
        firstName: customers.firstName,
      })
      .from(cards)
      .innerJoin(programs, eq(programs.id, cards.programId))
      .innerJoin(customers, eq(customers.id, cards.customerId))
      .where(where)
      .for("update", { of: cards });
    if (row === undefined) return null;
    const [benefit] = await this.tx
      .select({
        id: birthdayBenefits.id,
        text: birthdayBenefits.benefitText,
        expiresAt: birthdayBenefits.expiresAt,
      })
      .from(birthdayBenefits)
      .where(
        and(
          eq(birthdayBenefits.cardId, row.card.id),
          isNull(birthdayBenefits.redeemedAt),
          gt(birthdayBenefits.expiresAt, sql`now()`),
        ),
      )
      .orderBy(desc(birthdayBenefits.grantedAt))
      .limit(1);
    return {
      birthdayBenefit: benefit ?? null,
      card: toCard(row.card),
      lastStampAt: row.card.lastStampAt,
      program: {
        name: row.programName,
        stampsRequired: row.stampsRequired,
        rewardDescription: row.rewardDescription,
        minMinutesBetweenStamps: row.minMinutesBetweenStamps,
        milestones: milestoneListSchema.parse(row.milestones),
      },
      // Erased customers keep their card for the statistics, without a name (§2.7).
      customerFirstName: row.firstName ?? "",
    };
  }
}
