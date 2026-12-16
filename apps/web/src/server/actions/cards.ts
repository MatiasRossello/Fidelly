"use server";

import { DrizzleStampRepository } from "@fidelly/db";
import {
  addStamp,
  branchIdSchema,
  idempotencyKeySchema,
  lookupCard,
  redeemReward,
  type CardSnapshot,
  type Result,
  type StampError,
} from "@fidelly/domain";
import { z } from "zod";
import { authedAction, type AuthedContext } from "@/server/safe-action";
import { nudgeOutbox } from "@/server/outbox";
import { clock, ids } from "@/server/runtime";

/** What the scanner shows: the card, or why it was refused (never an exception). */
export type ScanAnswer =
  | { readonly ok: true; readonly card: CardView }
  | {
      readonly ok: false;
      readonly code: StampError["code"];
      readonly retryAfterSeconds: number | null;
    };
export type CardView = Omit<CardSnapshot, "changedFrom">;

const scanInput = z.object({
  branchId: branchIdSchema,
  // Typed, pasted or read from the QR; the use case checks the format.
  publicToken: z.string().trim().max(200),
});
const operationInput = scanInput.extend({ idempotencyKey: idempotencyKeySchema });

function stampDeps(ctx: AuthedContext) {
  return { stamps: new DrizzleStampRepository(ctx.tx), clock, ids };
}

function viewOf(snapshot: CardSnapshot): CardView {
  return {
    cardId: snapshot.cardId,
    customerFirstName: snapshot.customerFirstName,
    programName: snapshot.programName,
    rewardDescription: snapshot.rewardDescription,
    stamps: snapshot.stamps,
    stampsRequired: snapshot.stampsRequired,
    cycle: snapshot.cycle,
    status: snapshot.status,
    minMinutesBetweenStamps: snapshot.minMinutesBetweenStamps,
  };
}

function answerOf(result: Result<CardSnapshot, StampError>): ScanAnswer {
  if (!result.ok) {
    const { error } = result;
    return {
      ok: false,
      code: error.code,
      retryAfterSeconds: error.code === "too_soon" ? error.retryAfterSeconds : null,
    };
  }
  return { ok: true, card: viewOf(result.value) };
}

/** An operation that changed the card: audit entry (before and after) and wallet sync. */
function recordCardChange(ctx: AuthedContext, result: Result<CardSnapshot, StampError>) {
  if (!result.ok || result.value.changedFrom === null) return;
  const { cardId, stamps, cycle, status, changedFrom } = result.value;
  ctx.recordChange({ entityId: cardId, before: changedFrom, after: { stamps, cycle, status } });
  nudgeOutbox("card");
}

/** Shows the scanned card before the owner acts (CLAUDE.md §7, Escáner). Read only. */
export const lookupCardAction = authedAction
  .metadata({ action: "scanner.lookup", limit: "counter" })
  .inputSchema(scanInput)
  .action(async ({ parsedInput, ctx }) =>
    answerOf(await lookupCard(stampDeps(ctx), { businessId: ctx.business.id, ...parsedInput })),
  );

/** +1 stamp (CLAUDE.md §2.3, §6.5): same key twice = one stamp. */
export const addStampAction = authedAction
  .metadata({ action: "card.stamp", audit: { entity: "card" }, limit: "counter" })
  .inputSchema(operationInput)
  .action(async ({ parsedInput, ctx }) => {
    const result = await addStamp(stampDeps(ctx), { businessId: ctx.business.id, ...parsedInput });
    recordCardChange(ctx, result);
    return answerOf(result);
  });

/** Redeems the reward after the owner confirms; the card starts over (§2.3). */
export const redeemRewardAction = authedAction
  .metadata({ action: "card.redeem", audit: { entity: "card" }, limit: "counter" })
  .inputSchema(operationInput)
  .action(async ({ parsedInput, ctx }) => {
    const result = await redeemReward(stampDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    recordCardChange(ctx, result);
    return answerOf(result);
  });
