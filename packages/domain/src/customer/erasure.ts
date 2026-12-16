import type { Card, WalletPlatform } from "../card/card";
import type { CustomerErasureRepository } from "../ports/customer-erasure-repository";
import type { Clock, IdGenerator } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import type { DomainEvent } from "../shared/events";
import { eventIdSchema, type BusinessId, type CardId, type CustomerId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";

/** The customer's passes must stop working (Apple voided, Google INACTIVE). */
export type CustomerErased = DomainEvent<
  "CustomerErased",
  {
    readonly customerId: CustomerId;
    readonly cards: readonly {
      readonly cardId: CardId;
      readonly platform: WalletPlatform | null;
    }[];
  }
>;

export type ErasureError = DomainError<"customer_not_found" | "already_erased">;

/**
 * Erasure on request (CLAUDE.md §2.7, §6.9): personal data is blanked, tags are removed, every
 * card is voided and the history stays, anonymous, so statistics do not move. The passes are
 * voided by the sync job from the CustomerErased event.
 */
export async function eraseCustomer(
  deps: {
    readonly erasure: CustomerErasureRepository;
    readonly clock: Clock;
    readonly ids: IdGenerator;
  },
  input: { readonly businessId: BusinessId; readonly customerId: CustomerId },
): Promise<Result<{ readonly voidedCards: readonly Card[] }, ErasureError>> {
  const target = await deps.erasure.lock(input.businessId, input.customerId);
  if (target === null) return err(domainError("customer_not_found"));
  if (target.erasedAt !== null) return err(domainError("already_erased"));
  const voidedCards = target.cards.map((card): Card => ({ ...card, status: "voided" }));
  const event: CustomerErased = {
    id: eventIdSchema.parse(deps.ids.uuid()),
    type: "CustomerErased",
    businessId: input.businessId,
    occurredAt: deps.clock.now(),
    payload: {
      customerId: input.customerId,
      cards: voidedCards.map((card) => ({ cardId: card.id, platform: card.platform })),
    },
  };
  await deps.erasure.erase({
    businessId: input.businessId,
    customerId: input.customerId,
    voidedCards,
    event,
  });
  return ok({ voidedCards });
}
