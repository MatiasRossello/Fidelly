import "server-only";
import {
  DrizzleNotificationLedger,
  DrizzlePassContentSource,
  appleDevicesOf,
  branchCardsInWallets,
  cardsInWallets,
  forgetAppleDevice,
  claimPendingEvents,
  markEventsProcessed,
  recordJobFailure,
  touchApplePasses,
  type CardToSync,
  type Database,
  type OutboxEvent,
} from "@fidelly/db";
import { withServiceRole } from "@fidelly/db/admin";
import {
  cardIdSchema,
  syncCardPass,
  type NotificationLedger,
  type WalletPublisher,
} from "@fidelly/domain";
import {
  ApnsClient,
  ApplePushPublisher,
  placeholderLogo,
  SharpStripRenderer,
  type ApnsConfig,
} from "@fidelly/wallet-apple";
import { GoogleWalletPublisher, type GoogleWalletConfig } from "@fidelly/wallet-google";
import { NonRetriableError } from "inngest";
import { z } from "zod";
import { inngest } from "../client";
import {
  campaignDeliverSchema,
  outboxPending,
  walletSyncCard,
  walletSyncCardSchema,
} from "../events";
import { SupabasePassImageStore, type StorageConfig } from "../pass-images";

export interface WalletJobDeps {
  readonly database: Database;
  readonly storage: StorageConfig;
  /** null while the Google Wallet issuer is not configured: Android passes are not synced. */
  readonly google: GoogleWalletConfig | null;
  /** null while there is no Pass Type ID certificate: iPhones refresh only when they ask. */
  readonly apple: ApnsConfig | null;
}

const SYNC_JOB = "wallet/sync-card";
const BATCH = 100;
const RETRIES = 5;

/** Events that change one card's pass, and whether the customer is alerted. */
const CARD_EVENTS = {
  CardIssued: false,
  StampAdded: true,
  RewardRedeemed: true,
  StampsAdjusted: false,
  // Fase 5: the birthday benefit arrives with an alert (§2.4); its redemption updates silently.
  BirthdayBenefitGranted: true,
  BirthdayBenefitRedeemed: false,
} as const satisfies Record<string, boolean>;
const DISPATCHED = [
  ...Object.keys(CARD_EVENTS),
  "ProgramDesignChanged",
  "CustomerErased",
  "BranchPresenceChanged",
  "CampaignSent",
];

function isCardEvent(type: string): type is keyof typeof CARD_EVENTS {
  return Object.hasOwn(CARD_EVENTS, type);
}

const cardEventPayload = z.object({
  cardId: z.uuid(),
  platform: z.enum(["apple", "google"]).nullable(),
});
const designChangedPayload = z.object({ programId: z.uuid() });
const presenceChangedPayload = z.object({ branchId: z.uuid() });
const campaignSentPayload = z.object({ campaignId: z.uuid() });
const customerErasedPayload = z.object({ cards: z.array(cardEventPayload) });

/** Programs whose design changed in these events (their cards need new passes). */
export function changedPrograms(events: readonly OutboxEvent[]): string[] {
  const ids = events.flatMap((event) => {
    if (event.type !== "ProgramDesignChanged") return [];
    const payload = designChangedPayload.safeParse(event.payload);
    return payload.success ? [payload.data.programId] : [];
  });
  return [...new Set(ids)];
}

function syncOf(
  event: OutboxEvent,
  card: { readonly id: string; readonly platform: "apple" | "google" },
  id: string,
  notify: boolean,
) {
  return {
    id,
    name: SYNC_JOB,
    data: walletSyncCardSchema.parse({
      eventId: event.id,
      businessId: event.businessId,
      cardId: card.id,
      platform: card.platform,
      notify,
    }),
  };
}

/** Branches whose location went on or off in these events (their cards need new passes). */
export function changedBranches(events: readonly OutboxEvent[]): string[] {
  const ids = events.flatMap((event) => {
    if (event.type !== "BranchPresenceChanged") return [];
    const payload = presenceChangedPayload.safeParse(event.payload);
    return payload.success ? [payload.data.branchId] : [];
  });
  return [...new Set(ids)];
}

/** One delivery job per sent campaign; the event id keeps it from being sent twice. */
export function campaignDeliveriesFor(events: readonly OutboxEvent[]) {
  return events.flatMap((event) => {
    if (event.type !== "CampaignSent") return [];
    const payload = campaignSentPayload.safeParse(event.payload);
    if (!payload.success) return [];
    return [
      {
        id: `campaign-deliver-${event.id}`,
        name: "campaign/deliver" as const,
        data: campaignDeliverSchema.parse({
          campaignId: payload.data.campaignId,
          businessId: event.businessId,
        }),
      },
    ];
  });
}

/**
 * The syncs for a batch of events; ids are idempotency keys (event id, plus the card for a
 * design change). Card events: that card, alerting on stamps and redemptions.
 * ProgramDesignChanged: every card of the program in a wallet, silently.
 * CustomerErased: each of the customer's cards in a wallet, now voided, silently (CLAUDE.md §2.7).
 */
export function syncEventsFor(
  events: readonly OutboxEvent[],
  cardsByProgram: ReadonlyMap<string, readonly CardToSync[]> = new Map(),
  cardsByBranch: ReadonlyMap<string, readonly CardToSync[]> = new Map(),
) {
  return events.flatMap((event) => {
    // The branch opened or closed: every pass of the branch, silently (CLAUDE.md §2.6).
    if (event.type === "BranchPresenceChanged") {
      const payload = presenceChangedPayload.safeParse(event.payload);
      if (!payload.success) return [];
      return (cardsByBranch.get(payload.data.branchId) ?? []).map((card) =>
        syncOf(event, card, `sync-card-${event.id}-${card.id}`, false),
      );
    }
    if (event.type === "ProgramDesignChanged") {
      const payload = designChangedPayload.safeParse(event.payload);
      if (!payload.success) return [];
      return (cardsByProgram.get(payload.data.programId) ?? []).map((card) =>
        syncOf(event, card, `sync-card-${event.id}-${card.id}`, false),
      );
    }
    if (event.type === "CustomerErased") {
      const payload = customerErasedPayload.safeParse(event.payload);
      if (!payload.success) return [];
      return payload.data.cards.flatMap(({ cardId, platform }) =>
        platform === null
          ? []
          : [syncOf(event, { id: cardId, platform }, `sync-card-${event.id}-${cardId}`, false)],
      );
    }
    if (!isCardEvent(event.type)) return [];
    const payload = cardEventPayload.safeParse(event.payload);
    if (!payload.success || payload.data.platform === null) return [];
    const card = { id: payload.data.cardId, platform: payload.data.platform };
    return [syncOf(event, card, `sync-card-${event.id}`, CARD_EVENTS[event.type])];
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
          const events = await claimPendingEvents(tx, DISPATCHED, BATCH);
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
          const cardsByBranch = new Map<string, CardToSync[]>();
          for (const branchId of changedBranches(events)) {
            const branchCards = await branchCardsInWallets(tx, branchId);
            cardsByBranch.set(branchId, branchCards);
            await touchApplePasses(
              tx,
              branchCards.filter((card) => card.platform === "apple").map((card) => card.id),
              now,
            );
          }
          const syncs = [
            ...syncEventsFor(events, cardsByProgram, cardsByBranch),
            ...campaignDeliveriesFor(events),
          ];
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

/** APNs pushes to the devices of a card; each database step is its own short transaction. */
function applePublisher(database: Database, config: ApnsConfig): ApplePushPublisher {
  return new ApplePushPublisher(new ApnsClient(config), {
    devicesOf: (cardId) => withServiceRole(database, (tx) => appleDevicesOf(tx, cardId)),
    forget: (device) => withServiceRole(database, (tx) => forgetAppleDevice(tx, device)),
  });
}

/** What publishing a pass needs, shared by the card sync and the campaign delivery. */
export function passDeps(deps: WalletJobDeps) {
  const publishers: WalletPublisher[] = [
    ...(deps.google ? [new GoogleWalletPublisher(deps.google)] : []),
    ...(deps.apple ? [applePublisher(deps.database, deps.apple)] : []),
  ];
  const notifications: NotificationLedger = {
    claim: (request) =>
      withServiceRole(deps.database, (tx) => new DrizzleNotificationLedger(tx).claim(request)),
  };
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
  return { passes, images, publishers, notifications, clock: { now: () => new Date() } };
}

/** One card's pass, with retries and exponential backoff; final failures go to job_failures. */
function syncCard(deps: WalletJobDeps) {
  const sync = passDeps(deps);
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
        const result = await syncCardPass(sync, {
          cardId: cardIdSchema.parse(event.data.cardId),
          platform: event.data.platform,
          eventId: event.data.eventId,
          notify: event.data.notify,
        });
        if (result.ok) return result.value;
        throw failureFor(result.error.code);
      }),
  );
}

export function walletFunctions(deps: WalletJobDeps) {
  return [dispatchOutbox(deps), syncCard(deps)];
}
