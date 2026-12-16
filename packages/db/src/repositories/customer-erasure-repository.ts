import "server-only";
import type {
  BusinessId,
  Card,
  CustomerErased,
  CustomerErasureRepository,
  CustomerId,
  ErasureTarget,
} from "@fidelly/domain";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { cards, customers, customerTags, outboxEvents } from "../schema";
import { toCard } from "./stamp-repository";

/**
 * Erasure on request under the owner's RLS transaction (CLAUDE.md §2.7). The database only lets
 * the owner blank every personal field at once (trigger customers_only_erasure).
 */
export class DrizzleCustomerErasureRepository implements CustomerErasureRepository {
  constructor(private readonly tx: Transaction) {}

  async lock(businessId: BusinessId, customerId: CustomerId): Promise<ErasureTarget | null> {
    const [customer] = await this.tx
      .select({ erasedAt: customers.erasedAt })
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.businessId, businessId)))
      .for("update");
    if (customer === undefined) return null;
    const rows = await this.tx
      .select()
      .from(cards)
      .where(and(eq(cards.customerId, customerId), eq(cards.businessId, businessId)))
      .for("update");
    return { erasedAt: customer.erasedAt, cards: rows.map(toCard) };
  }

  async erase(change: {
    readonly businessId: BusinessId;
    readonly customerId: CustomerId;
    readonly voidedCards: readonly Card[];
    readonly event: CustomerErased;
  }): Promise<void> {
    const { businessId, customerId, voidedCards, event } = change;
    await this.tx
      .update(customers)
      .set({
        firstName: null,
        lastName: null,
        email: null,
        birthDate: null,
        marketingConsentAt: null,
        marketingTextVersion: null,
        // The database stamps its own clock (trigger); any non-null value asks for it.
        erasedAt: sql`now()`,
      })
      .where(and(eq(customers.id, customerId), eq(customers.businessId, businessId)));
    await this.tx
      .delete(customerTags)
      .where(and(eq(customerTags.customerId, customerId), eq(customerTags.businessId, businessId)));
    const ids = voidedCards.map((card) => card.id);
    if (ids.length > 0) {
      await this.tx
        .update(cards)
        .set({ status: "voided" })
        .where(and(inArray(cards.id, ids), eq(cards.businessId, businessId)));
    }
    await this.tx.insert(outboxEvents).values({
      id: event.id,
      businessId: event.businessId,
      type: event.type,
      payload: event.payload,
      occurredAt: event.occurredAt,
    });
  }
}
