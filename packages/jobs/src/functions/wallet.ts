import "server-only";
import {
  DrizzlePassContentSource,
  cardsInWallets,
  claimPendingEvents,
  markEventsProcessed,
  recordJobFailure,
  touchApplePasses,
  type CardToSync,
  type Database,
  type OutboxEvent,
} from "@fidelly/db";
import { withServiceRole } from "@fidelly/db/admin";
import { cardIdSchema, syncCardPass, type WalletPublisher } from "@fidelly/domain";
import { placeholderLogo, SharpStripRenderer } from "@fidelly/wallet-apple";
import { GoogleWalletPublisher, type GoogleWalletConfig } from "@fidelly/wallet-google";
import { NonRetriableError } from "inngest";
import { z } from "zod";
import { inngest } from "../client";
import { outboxPending, walletSyncCard, walletSyncCardSchema } from "../events";
import { SupabasePassImageStore, type StorageConfig } from "../pass-images";

export interface WalletJobDeps {
  readonly database: Database;
  readonly storage: StorageConfig;
  /** null while the Google Wallet issuer is not configured: Android passes are not synced. */
  readonly google: GoogleWalletConfig | null;
}

const SYNC_JOB = "wallet/sync-card";
const BATCH = 100;
const RETRIES = 5;

const cardIssuedPayload = z.object({
  cardId: z.uuid(),
  platform: z.enum(["apple", "google"]).nullable(),
});
const designChangedPayload = z.object({ programId: z.uuid() });

/** Programs whose design changed in these events (their cards need new passes). */
export function changedPrograms(events: readonly OutboxEvent[]): string[] {
  const ids = events.flatMap((event) => {
    if (event.type !== "ProgramDesignChanged") return [];
    const payload = designChangedPayload.safeParse(event.payload);
    return payload.success ? [payload.data.programId] : [];
  });
  return [...new Set(ids)];
}

function syncOf(event: OutboxEvent, cardId: string, platform: "apple" | "google", id: string) {
  return {
    id,
    name: SYNC_JOB,
    data: walletSyncCardSchema.parse({
      eventId: event.id,
      businessId: event.businessId,
      cardId,
      platform,
    }),
  };
}

/**
 * The syncs for a batch of events; ids are idempotency keys (event id, plus the card for a
 * design change). CardIssued: that card. ProgramDesignChanged: every Google card of the program
 * (Apple passes are marked changed by the dispatcher instead).
 */
export function syncEventsFor(
  events: readonly OutboxEvent[],
  cardsByProgram: ReadonlyMap<string, readonly CardToSync[]> = new Map(),
) {
  return events.flatMap((event) => {
    if (event.type === "ProgramDesignChanged") {
      const payload = designChangedPayload.safeParse(event.payload);
      if (!payload.success) return [];
      return (cardsByProgram.get(payload.data.programId) ?? [])
        .filter((card) => card.platform === "google")
        .map((card) => syncOf(event, card.id, card.platform, `sync-card-${event.id}-${card.id}`));
    }
    const payload = cardIssuedPayload.safeParse(event.payload);
    if (!payload.success || payload.data.platform === null) return [];
    return [syncOf(event, payload.data.cardId, payload.data.platform, `sync-card-${event.id}`)];
  });
}

/** Wallet down or rate limited: retry with backoff. Anything else will not get better. */
export function failureFor(code: string): Error {
  return code === "wallet_unavailable" ? new Error(code) : new NonRetriableError(code);
}

/**
 * Outbox → Inngest (CLAUDE.md §4.3). Runs every minute and right after a commit that wrote
 * events. Each event becomes one sync with the event id as idempotency key, so a dispatcher that
 * fails after sending cannot duplicate work. One dispatcher at a time; SKIP LOCKED covers overlaps.
 */
function dispatchOutbox(deps: WalletJobDeps) {
  return inngest.createFunction(
    {
      id: "outbox-dispatch",
      triggers: [{ cron: "* * * * *" }, outboxPending],
      concurrency: { limit: 1 },
      retries: 3,
    },
    async ({ step }) =>
      step.run("dispatch", () =>
        withServiceRole(deps.database, async (tx) => {
          const events = await claimPendingEvents(
            tx,
            ["CardIssued", "ProgramDesignChanged"],
            BATCH,
          );
          const now = new Date();
          const cardsByProgram = new Map<string, CardToSync[]>();
          for (const programId of changedPrograms(events)) {
            const programCards = await cardsInWallets(tx, programId);
            cardsByProgram.set(programId, programCards);
            const apple = programCards.filter((card) => card.platform === "apple");
            await touchApplePasses(
              tx,
              apple.map((card) => card.id),
              now,
            );
          }
          const syncs = syncEventsFor(events, cardsByProgram);
          if (syncs.length > 0) await inngest.send(syncs);
          await markEventsProcessed(
            tx,
            events.map((event) => event.id),
            now,
          );
          return { claimed: events.length, dispatched: syncs.length };
        }),
      ),
  );
}

/** One card's pass, with retries and exponential backoff; final failures go to job_failures. */
function syncCard(deps: WalletJobDeps) {
  const publishers: WalletPublisher[] = deps.google ? [new GoogleWalletPublisher(deps.google)] : [];
  const images = new SupabasePassImageStore(
    deps.storage,
    new SharpStripRenderer(),
    placeholderLogo,
  );
  // Short transactions: the content is read, then Google is called outside any transaction.
  const passes = {
    load: (cardId: Parameters<DrizzlePassContentSource["load"]>[0]) =>
      withServiceRole(deps.database, (tx) => new DrizzlePassContentSource(tx).load(cardId)),
  };

  return inngest.createFunction(
    {
      id: "wallet-sync-card",
      triggers: [walletSyncCard],
      retries: RETRIES,
      onFailure: async ({ event, error }) => {
        const original = walletSyncCardSchema.safeParse(event.data.event.data);
        await withServiceRole(deps.database, (tx) =>
          recordJobFailure(tx, {
            businessId: original.success ? original.data.businessId : null,
            job: SYNC_JOB,
            payload: original.success ? original.data : null,
            error: error.message,
            attempts: RETRIES + 1,
          }),
        );
      },
    },
    async ({ event, step }) =>
      step.run("publish", async () => {
        const result = await syncCardPass(
          { passes, images, publishers },
          { cardId: cardIdSchema.parse(event.data.cardId), platform: event.data.platform },
        );
        if (result.ok) return result.value;
        throw failureFor(result.error.code);
      }),
  );
}

export function walletFunctions(deps: WalletJobDeps) {
  return [dispatchOutbox(deps), syncCard(deps)];
}
