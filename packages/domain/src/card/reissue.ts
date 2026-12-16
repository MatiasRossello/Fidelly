import type { StampRepository } from "../ports/stamp-repository";
import { domainError, type DomainError } from "../shared/errors";
import type { BusinessId, CardId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import type { Card, WalletPlatform } from "./card";

export type ReissueError = DomainError<"card_not_found" | "card_not_active">;

/**
 * The customer lost the pass (CLAUDE.md §2.7): the owner reissues the same card, possibly for
 * the other wallet (a new phone). Stamps and history stay; only the platform may change.
 */
export async function reissuePass(
  deps: { readonly stamps: StampRepository },
  input: {
    readonly businessId: BusinessId;
    readonly cardId: CardId;
    readonly platform: WalletPlatform;
  },
): Promise<Result<{ readonly before: Card; readonly after: Card }, ReissueError>> {
  const target = await deps.stamps.lockById(input.businessId, input.cardId);
  if (target === null) return err(domainError("card_not_found"));
  const before = target.card;
  if (before.status === "voided") return err(domainError("card_not_active"));
  const after: Card = { ...before, platform: input.platform };
  if (before.platform !== input.platform) await deps.stamps.changePlatform(after);
  return ok({ before, after });
}
