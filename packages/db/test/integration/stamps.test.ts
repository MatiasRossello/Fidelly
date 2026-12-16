import { randomUUID } from "node:crypto";
import {
  addStamp,
  adjustStamps,
  domainError,
  err,
  redeemReward,
  syncCardPass,
  type Branch,
  type Card,
  type StampDeps,
  type WalletPublisher,
} from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase, type Transaction } from "../../src/client";
import { DrizzlePassContentSource } from "../../src/queries/pass-content";
import { recordJobFailure } from "../../src/queries/outbox";
import { DrizzleStampRepository } from "../../src/repositories/stamp-repository";
import {
  applePasses,
  cards,
  jobFailures,
  outboxEvents,
  redemptions,
  stampEvents,
} from "../../src/schema";
import {
  asOwner as asOwnerIn,
  businessWithActiveProgram,
  clock,
  enrollAnonymously,
  ids,
  type Owner,
} from "./card-fixture";

describe("stamps against the real database (CLAUDE.md §2.3, §6.5)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Owner;
  let other: Owner;
  let branch: Branch;
  let otherBranch: Branch;
  let joinCode: string;

  const asOwner = <T>(who: Owner, work: (tx: Transaction) => Promise<T>) =>
    asOwnerIn(database, who, work);
  const deps = (tx: Transaction): StampDeps => ({
    stamps: new DrizzleStampRepository(tx),
    clock,
    ids,
  });
  const scan = (who: Owner, card: Card, idempotencyKey = randomUUID(), at = branch) => ({
    businessId: who.business.id,
    branchId: at.id,
    publicToken: card.publicToken,
    idempotencyKey,
  });

  async function newCard(): Promise<Card> {
    const enrolled = await enrollAnonymously(database, joinCode, `s-${randomUUID()}@example.com`);
    if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("sign-up failed");
    return enrolled.value.card;
  }

  /** Lets a test skip the minimum time without waiting (the trigger sets it on real scans). */
  async function forgetLastStamp(card: Card): Promise<void> {
    await database.update(cards).set({ lastStampAt: null }).where(eq(cards.id, card.id));
  }

  beforeAll(async () => {
    ({ owner, branch, joinCode } = await businessWithActiveProgram(database, "Café Sellos"));
    ({ owner: other, branch: otherBranch } = await businessWithActiveProgram(
      database,
      "Café Vecino",
    ));
  });

  it("adds a stamp: card, history, outbox, last stamp time and the Apple pass date", async () => {
    const card = await newCard();
    const serial = randomUUID().replaceAll("-", "");
    await database.insert(applePasses).values({
      cardId: card.id,
      businessId: card.businessId,
      serialNumber: serial,
      authTokenHash: Buffer.alloc(32),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const result = await asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card)));
    expect(result).toMatchObject({ ok: true, value: { stamps: 1, customerFirstName: "Ana" } });

    const [stored] = await database.select().from(cards).where(eq(cards.id, card.id));
    expect(stored).toMatchObject({ stamps: 1, status: "in_progress" });
    expect(stored?.lastStampAt).toBeInstanceOf(Date);
    const history = await database
      .select()
      .from(stampEvents)
      .where(eq(stampEvents.cardId, card.id));
    expect(history).toMatchObject([{ kind: "scan", delta: 1, cycle: 1, reason: null }]);
    const events = await database
      .select({ type: outboxEvents.type, payload: outboxEvents.payload })
      .from(outboxEvents)
      .where(sql`${outboxEvents.payload}->>'cardId' = ${card.id}`);
    expect(events).toContainEqual({
      type: "StampAdded",
      payload: { cardId: card.id, platform: "google", stamps: 1 },
    });
    const [pass] = await database.select().from(applePasses).where(eq(applePasses.cardId, card.id));
    expect(pass?.updatedAt.getTime()).toBeGreaterThan(Date.parse("2026-01-02T00:00:00.000Z"));
  });

  it("a repeated key adds one stamp, even when both requests run at the same time", async () => {
    const card = await newCard();
    const key = randomUUID();
    const both = await Promise.all([
      asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card, key))),
      asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card, key))),
    ]);
    expect(both.map((result) => result.ok && result.value.stamps)).toEqual([1, 1]);
    const history = await database
      .select()
      .from(stampEvents)
      .where(eq(stampEvents.cardId, card.id));
    expect(history).toHaveLength(1);
  });

  it("two different keys at the same time: the card lock lets only one through", async () => {
    const card = await newCard();
    const both = await Promise.all([
      asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card))),
      asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card))),
    ]);
    expect(both.filter((result) => result.ok)).toHaveLength(1);
    expect(both.find((result) => !result.ok)).toMatchObject({ error: { code: "too_soon" } });
  });

  it("refuses a card of another branch or another business", async () => {
    const card = await newCard();
    const wrongBranch = await asOwner(other, (tx) =>
      addStamp(deps(tx), scan(other, card, randomUUID(), otherBranch)),
    );
    expect(wrongBranch).toEqual({ ok: false, error: { code: "card_not_found" } });
    const asIfMine = await asOwner(other, (tx) =>
      addStamp(deps(tx), { ...scan(other, card), businessId: owner.business.id }),
    );
    expect(asIfMine).toEqual({ ok: false, error: { code: "card_not_found" } });
    const [stored] = await database.select().from(cards).where(eq(cards.id, card.id));
    expect(stored?.stamps).toBe(0);
  });

  it("completes, redeems once per cycle and starts over", async () => {
    const card = await newCard();
    await database.update(cards).set({ stamps: 9 }).where(eq(cards.id, card.id));
    const last = await asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card)));
    expect(last).toMatchObject({ ok: true, value: { stamps: 10, status: "reward_available" } });

    const redeemed = await asOwner(owner, (tx) => redeemReward(deps(tx), scan(owner, card)));
    expect(redeemed).toMatchObject({
      ok: true,
      value: { stamps: 0, cycle: 2, status: "in_progress" },
    });
    const rows = await database.select().from(redemptions).where(eq(redemptions.cardId, card.id));
    expect(rows).toMatchObject([{ cycle: 1 }]);

    // The database itself refuses a second redemption of the same cycle.
    await expect(
      database.insert(redemptions).values({
        stampEventId: randomUUID(),
        businessId: card.businessId,
        cardId: card.id,
        cycle: 1,
      }),
    ).rejects.toThrow();
    await forgetLastStamp(card);
    const next = await asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card)));
    expect(next).toMatchObject({ ok: true, value: { stamps: 1, cycle: 2 } });
  });

  it("adjusts with a reason, recorded as manual", async () => {
    const card = await newCard();
    const adjusted = await asOwner(owner, (tx) =>
      adjustStamps(deps(tx), {
        businessId: owner.business.id,
        cardId: card.id,
        idempotencyKey: randomUUID(),
        adjustment: { delta: 3, reason: "Se olvidó la tarjeta" },
      }),
    );
    expect(adjusted).toMatchObject({ ok: true, value: { stamps: 3 } });
    const history = await database
      .select()
      .from(stampEvents)
      .where(eq(stampEvents.cardId, card.id));
    expect(history).toMatchObject([{ kind: "manual", delta: 3, reason: "Se olvidó la tarjeta" }]);
    const [stored] = await database.select().from(cards).where(eq(cards.id, card.id));
    // A manual adjustment does not start the minimum time.
    expect(stored?.lastStampAt).toBeNull();
  });

  it("Google not answering never loses the stamp: the sync fails retriably and is recorded", async () => {
    const card = await newCard();
    const stamped = await asOwner(owner, (tx) => addStamp(deps(tx), scan(owner, card)));
    expect(stamped).toMatchObject({ ok: true, value: { stamps: 1 } });

    // The simulated adapter of FASES.md: Google times out on every attempt.
    const attempts: number[] = [];
    const unresponsive: WalletPublisher = {
      platform: "google",
      publish: () => {
        attempts.push(attempts.length + 1);
        return Promise.resolve(err(domainError("wallet_unavailable")));
      },
      publishMessage: () => Promise.resolve(err(domainError("wallet_unavailable"))),
    };
    const sync = () =>
      withServiceRole(database, (tx) =>
        syncCardPass(
          {
            passes: new DrizzlePassContentSource(tx),
            images: {
              urlsFor: () =>
                Promise.resolve({
                  logoUrl: "https://x.test/l.png",
                  progressUrl: "https://x.test/s.png",
                }),
            },
            publishers: [unresponsive],
            notifications: { claim: () => Promise.resolve(true) },
            clock,
          },
          { cardId: card.id, platform: "google", eventId: randomUUID(), notify: true },
        ),
      );
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(await sync()).toEqual(err(domainError("wallet_unavailable")));
    }
    expect(attempts).toEqual([1, 2, 3]);

    // When the job gives up, the failure is visible to the superadmin; the stamp stays.
    await withServiceRole(database, (tx) =>
      recordJobFailure(tx, {
        businessId: card.businessId,
        job: "wallet/sync-card",
        payload: { cardId: card.id },
        error: "wallet_unavailable",
        attempts: 6,
      }),
    );
    const failures = await database
      .select()
      .from(jobFailures)
      .where(sql`${jobFailures.payload}->>'cardId' = ${card.id}`);
    expect(failures).toHaveLength(1);
    const [stored] = await database.select().from(cards).where(eq(cards.id, card.id));
    expect(stored?.stamps).toBe(1);
  });
});
