"use server";

import { DrizzlePassContentSource, DrizzleStampRepository } from "@fidelly/db";
import {
  addStamp,
  adjustStamps,
  branchIdSchema,
  cardIdSchema,
  idempotencyKeySchema,
  lookupCard,
  MANUAL_ADJUSTMENT_REASON,
  redeemBirthdayBenefit,
  redeemReward,
  reissuePass,
  walletPlatforms,
  type CardSnapshot,
  type Result,
  type StampError,
} from "@fidelly/domain";
import QRCode from "qrcode";
import { z } from "zod";
import { env } from "@/env";
import { PASS_LINK_TTL_SECONDS, storePassLink } from "@/server/pass-links";
import { authedAction, failWith, type AuthedContext } from "@/server/safe-action";
import { appleDownloadPath, googleSaveLink } from "@/server/wallet-links";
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
export type CardView = Omit<
  CardSnapshot,
  "changedFrom" | "redeemedBirthdayBenefitId" | "birthdayBenefit"
> & {
  /** ISO date: the view crosses the server/client boundary as JSON. */
  readonly birthdayBenefit: { readonly text: string; readonly expiresAt: string } | null;
};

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
    nextReward: snapshot.nextReward,
    milestoneReached: snapshot.milestoneReached,
    birthdayBenefit:
      snapshot.birthdayBenefit === null
        ? null
        : {
            text: snapshot.birthdayBenefit.text,
            expiresAt: snapshot.birthdayBenefit.expiresAt.toISOString(),
          },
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

/** Redeems the birthday benefit once, after the owner confirms (CLAUDE.md §2.4). */
export const redeemBirthdayAction = authedAction
  .metadata({ action: "card.birthday", audit: { entity: "card" }, limit: "counter" })
  .inputSchema(operationInput)
  .action(async ({ parsedInput, ctx }) => {
    const result = await redeemBirthdayBenefit(stampDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (result.ok && result.value.redeemedBirthdayBenefitId !== null) {
      ctx.recordChange({
        entityId: result.value.cardId,
        before: { birthdayBenefit: result.value.redeemedBirthdayBenefitId },
        after: { birthdayBenefit: "redeemed" },
      });
      nudgeOutbox("card");
    }
    return answerOf(result);
  });

/** Manual adjustment from the customer page; the reason is optional (CLAUDE.md §2.3). */
export const adjustStampsAction = authedAction
  .metadata({ action: "card.adjust", audit: { entity: "card" } })
  .inputSchema(
    z.object({
      cardId: cardIdSchema,
      idempotencyKey: idempotencyKeySchema,
      delta: z.coerce.number().int(),
      reason: z.string().max(200).optional(),
    }),
  )
  .action(async ({ parsedInput: { cardId, idempotencyKey, delta, reason: given }, ctx }) => {
    const reason = given?.trim() || MANUAL_ADJUSTMENT_REASON;
    const result = await adjustStamps(stampDeps(ctx), {
      businessId: ctx.business.id,
      cardId,
      idempotencyKey,
      adjustment: { delta, reason },
    });
    if (result.ok && result.value.changedFrom !== null) {
      const { stamps, cycle, status, changedFrom } = result.value;
      ctx.recordChange({
        entityId: cardId,
        before: changedFrom,
        after: { stamps, cycle, status, reason },
      });
      nudgeOutbox("card");
    }
    return answerOf(result);
  });

/**
 * Reissues a lost pass (CLAUDE.md §2.7) for the wallet the customer has now. The link is built
 * here, with the owner's session, and kept ten minutes behind a short id; the QR on screen
 * points to /api/wallet/pass/<id>, which only redirects.
 */
export const reissuePassAction = authedAction
  .metadata({ action: "card.reissue", audit: { entity: "card" } })
  .inputSchema(z.object({ cardId: cardIdSchema, platform: z.enum(walletPlatforms) }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await reissuePass(
      { stamps: new DrizzleStampRepository(ctx.tx) },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    const now = clock.now();
    const content = await new DrizzlePassContentSource(ctx.tx).load(parsedInput.cardId);
    if (content === null) failWith({ code: "not_found" });
    const target =
      parsedInput.platform === "google"
        ? googleSaveLink(content, now)
        : appleDownloadPath(result.value.after, now);
    if (target === null) failWith({ code: "wallet_not_configured" });

    const appUrl = new URL(env.NEXT_PUBLIC_APP_URL);
    const id = await storePassLink(new URL(target, appUrl).toString());
    const url = new URL(`/api/wallet/pass/${id}`, appUrl).toString();
    const qr = await QRCode.toDataURL(url, { margin: 2, errorCorrectionLevel: "M", width: 512 });
    ctx.recordChange({
      entityId: parsedInput.cardId,
      before: { platform: result.value.before.platform },
      after: { platform: result.value.after.platform },
    });
    return { qr, url, expiresInMinutes: PASS_LINK_TTL_SECONDS / 60 };
  });
