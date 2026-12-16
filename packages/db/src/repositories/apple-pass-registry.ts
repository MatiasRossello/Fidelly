import "server-only";
import {
  businessIdSchema,
  cardIdSchema,
  type ApplePassRecord,
  type ApplePassRegistry,
  type CardId,
} from "@fidelly/domain";
import { and, eq, inArray, max, sql } from "drizzle-orm";
import type { Transaction } from "../client";
import { applePasses, appleRegistrations, cards } from "../schema";

type ApplePassRow = typeof applePasses.$inferSelect;

function toRecord(row: ApplePassRow): ApplePassRecord {
  return {
    cardId: cardIdSchema.parse(row.cardId),
    businessId: businessIdSchema.parse(row.businessId),
    serialNumber: row.serialNumber,
    authTokenHash: new Uint8Array(row.authTokenHash),
    updatedAt: row.updatedAt,
    voided: row.voided,
  };
}

/**
 * Apple passes and device registrations. Runs as service_role (web service and jobs only,
 * CLAUDE.md §6.2): devices are not users, the pass token is their credential.
 */
export class DrizzleApplePassRegistry implements ApplePassRegistry {
  constructor(private readonly tx: Transaction) {}

  async findBySerial(serialNumber: string): Promise<ApplePassRecord | null> {
    const [row] = await this.tx
      .select()
      .from(applePasses)
      .where(eq(applePasses.serialNumber, serialNumber));
    return row ? toRecord(row) : null;
  }

  async ensure(pass: Omit<ApplePassRecord, "updatedAt" | "voided">): Promise<ApplePassRecord> {
    await this.tx
      .insert(applePasses)
      .values({
        cardId: pass.cardId,
        businessId: pass.businessId,
        serialNumber: pass.serialNumber,
        authTokenHash: Buffer.from(pass.authTokenHash),
      })
      .onConflictDoNothing({ target: applePasses.cardId });
    const [row] = await this.tx
      .select()
      .from(applePasses)
      .where(eq(applePasses.cardId, pass.cardId));
    if (!row) throw new Error("apple pass missing after insert");
    return toRecord(row);
  }

  async register(registration: {
    readonly deviceLibraryId: string;
    readonly serialNumber: string;
    readonly businessId: string;
    readonly pushToken: string;
  }): Promise<"created" | "updated"> {
    const [row] = await this.tx
      .insert(appleRegistrations)
      .values(registration)
      .onConflictDoUpdate({
        target: [appleRegistrations.deviceLibraryId, appleRegistrations.serialNumber],
        set: { pushToken: registration.pushToken },
      })
      // xmax = 0 only for a freshly inserted row.
      .returning({ inserted: sql<boolean>`(xmax = 0)` });
    // Back in a wallet: the card no longer counts as removed (iOS metric, CLAUDE.md §4.4).
    await this.tx
      .update(cards)
      .set({ walletRemovedAt: null })
      .where(
        inArray(
          cards.id,
          this.tx
            .select({ id: applePasses.cardId })
            .from(applePasses)
            .where(eq(applePasses.serialNumber, registration.serialNumber)),
        ),
      );
    return row?.inserted ? "created" : "updated";
  }

  async unregister(deviceLibraryId: string, serialNumber: string) {
    await this.tx
      .delete(appleRegistrations)
      .where(
        and(
          eq(appleRegistrations.deviceLibraryId, deviceLibraryId),
          eq(appleRegistrations.serialNumber, serialNumber),
        ),
      );
    const [row] = await this.tx
      .select({ remaining: sql<number>`count(*)::int` })
      .from(appleRegistrations)
      .where(eq(appleRegistrations.serialNumber, serialNumber));
    return { remaining: row?.remaining ?? 0 };
  }

  async markRemovedFromWallet(cardId: CardId, at: Date): Promise<void> {
    await this.tx.update(cards).set({ walletRemovedAt: at }).where(eq(cards.id, cardId));
  }

  async serialsUpdatedSince(deviceLibraryId: string, since: Date | null) {
    const changed = and(
      eq(appleRegistrations.deviceLibraryId, deviceLibraryId),
      // The tag travels as milliseconds; Postgres keeps microseconds.
      since === null
        ? undefined
        : sql`date_trunc('milliseconds', ${applePasses.updatedAt}) > ${since.toISOString()}::timestamptz`,
    );
    const from = this.tx
      .select({ serialNumber: applePasses.serialNumber, updatedAt: applePasses.updatedAt })
      .from(appleRegistrations)
      .innerJoin(applePasses, eq(applePasses.serialNumber, appleRegistrations.serialNumber))
      .where(changed);
    const rows = await from;
    const [latest] = await this.tx
      .select({ lastUpdated: max(applePasses.updatedAt) })
      .from(appleRegistrations)
      .innerJoin(applePasses, eq(applePasses.serialNumber, appleRegistrations.serialNumber))
      .where(changed);
    return {
      serialNumbers: rows.map((row) => row.serialNumber),
      lastUpdated: latest?.lastUpdated ?? null,
    };
  }

  async pushTokens(serialNumber: string): Promise<readonly string[]> {
    const rows = await this.tx
      .select({ pushToken: appleRegistrations.pushToken })
      .from(appleRegistrations)
      .where(eq(appleRegistrations.serialNumber, serialNumber));
    return rows.map((row) => row.pushToken);
  }
}
