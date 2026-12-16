import "server-only";
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm";
import type { Transaction } from "../client";
import { applePasses, cards } from "../schema";

export interface CardToSync {
  readonly id: string;
  readonly platform: "apple" | "google";
}

/** Live cards of a program that are in a wallet: a design change updates their passes (§2.2). */
export async function cardsInWallets(tx: Transaction, programId: string): Promise<CardToSync[]> {
  const rows = await tx
    .select({ id: cards.id, platform: cards.platform })
    .from(cards)
    .where(
      and(eq(cards.programId, programId), ne(cards.status, "voided"), isNotNull(cards.platform)),
    );
  return rows.flatMap((row) => (row.platform ? [{ id: row.id, platform: row.platform }] : []));
}

/**
 * Marks Apple passes as changed: devices fetch them on their next check (passesUpdatedSince).
 * The push that makes them check at once (APNs) comes with Fase 3.
 */
export async function touchApplePasses(
  tx: Transaction,
  cardIds: readonly string[],
  at: Date,
): Promise<void> {
  if (cardIds.length === 0) return;
  await tx
    .update(applePasses)
    .set({ updatedAt: at })
    .where(inArray(applePasses.cardId, [...cardIds]));
}
