import type { Card } from "../card/card";
import type { CustomerErased } from "../customer/erasure";
import type { BusinessId, CustomerId } from "../shared/ids";

export interface ErasureTarget {
  readonly erasedAt: Date | null;
  readonly cards: readonly Card[];
}

/**
 * Erasure on request. `lock` takes a row lock on the customer; `erase` blanks the personal
 * fields, removes the tags, voids the cards and writes the outbox event in one transaction.
 */
export interface CustomerErasureRepository {
  lock(businessId: BusinessId, customerId: CustomerId): Promise<ErasureTarget | null>;
  erase(change: {
    readonly businessId: BusinessId;
    readonly customerId: CustomerId;
    readonly voidedCards: readonly Card[];
    readonly event: CustomerErased;
  }): Promise<void>;
}
