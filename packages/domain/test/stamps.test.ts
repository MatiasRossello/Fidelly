import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addStamp,
  adjustStamps,
  branchIdSchema,
  cardIdSchema,
  customerIdSchema,
  lookupCard,
  publicTokenSchema,
  redeemReward,
  reissuePass,
  restartAfterRedeem,
  redeemBirthdayBenefit,
  type Card,
  type StampDeps,
  type StampTarget,
} from "../src";
import { aBranch, aBusiness, aProgram } from "./support/fixtures";
import { InMemoryStampRepository } from "./support/in-memory-stamp-repository";

const business = aBusiness();
const branch = aBranch(business.id);
const program = aProgram(branch, { status: "active" });
const token = "t".repeat(43);

function aCard(overrides: Partial<Card> = {}): Card {
  return {
    id: cardIdSchema.parse(randomUUID()),
    businessId: business.id,
    branchId: branch.id,
    programId: program.id,
    customerId: customerIdSchema.parse(randomUUID()),
    publicToken: publicTokenSchema.parse(token),
    stamps: 0,
    cycle: 1,
    status: "in_progress",
    platform: "google",
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
    ...overrides,
  };
}

let now: Date;
let repository: InMemoryStampRepository;
let deps: StampDeps;
let card: Card;

function seed(
  overrides: Partial<Card> = {},
  lastStampAt: Date | null = null,
  birthdayBenefit: StampTarget["birthdayBenefit"] = null,
): void {
  card = aCard(overrides);
  repository.targets.clear();
  repository.add({
    card,
    lastStampAt,
    program: {
      name: program.name,
      stampsRequired: 3,
      rewardDescription: program.rewardDescription,
      minMinutesBetweenStamps: 10,
      milestones: [{ stamp: 1, reward: "10 % off" }],
    },
    customerFirstName: "Ana",
    birthdayBenefit,
  });
}

const scan = () => ({
  businessId: business.id,
  branchId: branch.id,
  publicToken: token,
  idempotencyKey: randomUUID(),
});

beforeEach(() => {
  now = new Date("2026-12-16T15:00:00.000Z");
  repository = new InMemoryStampRepository();
  deps = {
    stamps: repository,
    clock: { now: () => now },
    ids: { uuid: () => randomUUID() },
  };
  seed();
});

describe("addStamp", () => {
  it("adds one stamp, keeps the history line and the outbox event", async () => {
    const result = await addStamp(deps, scan());
    expect(result).toMatchObject({
      ok: true,
      value: { stamps: 1, stampsRequired: 3, status: "in_progress", customerFirstName: "Ana" },
    });
    const [change] = repository.saved;
    expect(change?.stampEvent).toMatchObject({ delta: 1, kind: "scan", cycle: 1, reason: null });
    expect(change?.outbox).toMatchObject({
      type: "StampAdded",
      businessId: business.id,
      payload: { cardId: card.id, platform: "google", stamps: 1 },
    });
  });

  it("says when the stamp earns a partial reward, and what comes next", async () => {
    const first = await addStamp(deps, scan());
    expect(first).toMatchObject({
      ok: true,
      value: {
        stamps: 1,
        milestoneReached: { stamp: 1, reward: "10 % off" },
        nextReward: { stamp: 3, reward: program.rewardDescription },
      },
    });
    now = new Date(now.getTime() + 11 * 60_000);
    const second = await addStamp(deps, scan());
    expect(second).toMatchObject({ ok: true, value: { stamps: 2, milestoneReached: null } });
    // Looking the card up later does not announce the partial reward again.
    const looked = await lookupCard(deps, scan());
    expect(looked).toMatchObject({ ok: true, value: { milestoneReached: null } });
  });

  it("answers a repeated key with the same card and adds nothing (double tap)", async () => {
    const input = scan();
    const first = await addStamp(deps, input);
    expect(first).toMatchObject({
      ok: true,
      value: { changedFrom: { stamps: 0, cycle: 1, status: "in_progress" } },
    });
    const again = await addStamp(deps, input);
    expect(again).toMatchObject({ ok: true, value: { stamps: 1, changedFrom: null } });
    expect(repository.saved).toHaveLength(1);
  });

  it("refuses a stamp before the minimum time and says when to retry", async () => {
    await addStamp(deps, scan());
    now = new Date(now.getTime() + 4 * 60_000);
    const early = await addStamp(deps, scan());
    expect(early).toEqual({ ok: false, error: { code: "too_soon", retryAfterSeconds: 360 } });
    now = new Date(now.getTime() + 6 * 60_000);
    expect(await addStamp(deps, scan())).toMatchObject({ ok: true, value: { stamps: 2 } });
  });

  it("makes the reward available on the last stamp and refuses more stamps", async () => {
    seed({ stamps: 2 });
    expect(await addStamp(deps, scan())).toMatchObject({
      ok: true,
      value: { stamps: 3, status: "reward_available" },
    });
    now = new Date(now.getTime() + 60 * 60_000);
    expect(await addStamp(deps, scan())).toEqual({
      ok: false,
      error: { code: "reward_pending" },
    });
  });

  it("refuses a card from another branch, another business, unknown or voided", async () => {
    const otherBranch = { ...scan(), branchId: branchIdSchema.parse(randomUUID()) };
    expect(await addStamp(deps, otherBranch)).toEqual({
      ok: false,
      error: { code: "wrong_branch" },
    });
    const otherBusiness = { ...scan(), businessId: aBusiness().id };
    expect(await addStamp(deps, otherBusiness)).toEqual({
      ok: false,
      error: { code: "card_not_found" },
    });
    expect(await addStamp(deps, { ...scan(), publicToken: "not a token" })).toEqual({
      ok: false,
      error: { code: "card_not_found" },
    });
    seed({ status: "voided" });
    expect(await addStamp(deps, scan())).toEqual({
      ok: false,
      error: { code: "card_not_active" },
    });
    expect(repository.saved).toHaveLength(0);
  });

  it("accepts the token with surrounding spaces (typed or pasted from a reader)", async () => {
    expect(await addStamp(deps, { ...scan(), publicToken: ` ${token}\n` })).toMatchObject({
      ok: true,
    });
  });
});

describe("redeemReward", () => {
  it("restarts the card: 0 stamps, next cycle, in progress", async () => {
    seed({ stamps: 3, status: "reward_available" });
    const result = await redeemReward(deps, scan());
    expect(result).toMatchObject({
      ok: true,
      value: { stamps: 0, cycle: 2, status: "in_progress" },
    });
    const [change] = repository.saved;
    expect(change?.stampEvent).toMatchObject({ kind: "redeem", delta: -3, cycle: 1 });
    expect(change?.outbox).toMatchObject({ type: "RewardRedeemed", payload: { cycle: 2 } });
  });

  it("redeems once for a repeated key", async () => {
    seed({ stamps: 3, status: "reward_available" });
    const input = scan();
    await redeemReward(deps, input);
    expect(await redeemReward(deps, input)).toMatchObject({ ok: true, value: { cycle: 2 } });
    expect(repository.saved).toHaveLength(1);
  });

  it("refuses when there is no reward yet", async () => {
    seed({ stamps: 2 });
    expect(await redeemReward(deps, scan())).toEqual({ ok: false, error: { code: "no_reward" } });
  });

  it("does not wait for the minimum time after a redemption", async () => {
    seed({ stamps: 3, status: "reward_available" }, now);
    await redeemReward(deps, scan());
    now = new Date(now.getTime() + 11 * 60_000);
    expect(await addStamp(deps, scan())).toMatchObject({
      ok: true,
      value: { stamps: 1, cycle: 2 },
    });
  });
});

describe("restartAfterRedeem", () => {
  it("is the single place deciding what happens after a redemption", () => {
    expect(
      restartAfterRedeem(aCard({ stamps: 3, cycle: 4, status: "reward_available" })),
    ).toMatchObject({ stamps: 0, cycle: 5, status: "in_progress" });
  });
});

describe("adjustStamps", () => {
  const adjust = (adjustment: unknown, key = randomUUID()) =>
    adjustStamps(deps, {
      businessId: business.id,
      cardId: card.id,
      idempotencyKey: key,
      adjustment,
    });

  it("adds or removes stamps with a reason, ignoring the minimum time", async () => {
    seed({ stamps: 1 }, now);
    expect(await adjust({ delta: 1, reason: "Se olvidó la tarjeta" })).toMatchObject({
      ok: true,
      value: { stamps: 2 },
    });
    expect(repository.saved[0]?.stampEvent).toMatchObject({
      kind: "manual",
      delta: 1,
      reason: "Se olvidó la tarjeta",
    });
    expect(repository.saved[0]?.outbox).toMatchObject({ type: "StampsAdjusted" });
    expect(await adjust({ delta: -2, reason: "Sello por error" })).toMatchObject({
      ok: true,
      value: { stamps: 0 },
    });
  });

  it("keeps stamps between 0 and the goal, recording the real change", async () => {
    seed({ stamps: 2 });
    expect(await adjust({ delta: 5, reason: "Compensación" })).toMatchObject({
      ok: true,
      value: { stamps: 3, status: "reward_available" },
    });
    expect(repository.saved[0]?.stampEvent.delta).toBe(1);
    expect(await adjust({ delta: -5, reason: "Corrección" })).toMatchObject({
      ok: true,
      value: { stamps: 0, status: "in_progress" },
    });
  });

  it("refuses a missing reason, zero, a change with no effect, or an unknown card", async () => {
    expect(await adjust({ delta: 1, reason: " " })).toEqual({
      ok: false,
      error: { code: "invalid_adjustment" },
    });
    expect(await adjust({ delta: 0, reason: "Nada" })).toEqual({
      ok: false,
      error: { code: "invalid_adjustment" },
    });
    expect(await adjust({ delta: -1, reason: "Ya está en cero" })).toEqual({
      ok: false,
      error: { code: "invalid_adjustment" },
    });
    const unknown = await adjustStamps(deps, {
      businessId: aBusiness().id,
      cardId: card.id,
      idempotencyKey: randomUUID(),
      adjustment: { delta: 1, reason: "Otro comercio" },
    });
    expect(unknown).toEqual({ ok: false, error: { code: "card_not_found" } });
    expect(repository.saved).toHaveLength(0);
  });
});

describe("lookupCard", () => {
  it("shows the card without changing it", async () => {
    expect(await lookupCard(deps, scan())).toMatchObject({
      ok: true,
      value: { stamps: 0, programName: program.name, minMinutesBetweenStamps: 10 },
    });
    expect(repository.saved).toHaveLength(0);
  });
});

describe("reissuePass", () => {
  const reissue = (platform: "apple" | "google", businessId = business.id) =>
    reissuePass({ stamps: repository }, { businessId, cardId: card.id, platform });

  it("keeps the same card and its stamps, moving it to the other wallet", async () => {
    seed({ stamps: 2, platform: "apple" });
    const result = await reissue("google");
    expect(result).toMatchObject({
      ok: true,
      value: { before: { platform: "apple" }, after: { platform: "google", stamps: 2 } },
    });
    expect(repository.platformChanges).toHaveLength(1);
  });

  it("changes nothing when the wallet is the same", async () => {
    seed({ platform: "google" });
    expect(await reissue("google")).toMatchObject({ ok: true });
    expect(repository.platformChanges).toEqual([]);
  });

  it("refuses a voided card or a card of another business", async () => {
    seed({ status: "voided" });
    expect(await reissue("google")).toEqual({ ok: false, error: { code: "card_not_active" } });
    expect(await reissue("google", aBusiness().id)).toEqual({
      ok: false,
      error: { code: "card_not_found" },
    });
  });
});

describe("redeemBirthdayBenefit", () => {
  const benefit = {
    id: randomUUID(),
    text: "Un café de regalo",
    expiresAt: new Date("2026-12-20T13:00:00.000Z"),
  };

  it("shows the available benefit when the card is scanned", async () => {
    seed({}, null, benefit);
    const result = await lookupCard(deps, scan());
    expect(result).toMatchObject({
      ok: true,
      value: { birthdayBenefit: { text: benefit.text, expiresAt: benefit.expiresAt } },
    });
  });

  it("redeems once without touching the stamps, and a repeated key replays", async () => {
    seed({ stamps: 2 }, null, benefit);
    const operation = scan();
    const first = await redeemBirthdayBenefit(deps, operation);
    expect(first).toMatchObject({
      ok: true,
      value: { stamps: 2, birthdayBenefit: null, redeemedBirthdayBenefitId: benefit.id },
    });
    expect(repository.birthdayRedemptions).toHaveLength(1);
    expect(repository.birthdayRedemptions[0]?.outbox.type).toBe("BirthdayBenefitRedeemed");

    const replayed = await redeemBirthdayBenefit(deps, operation);
    expect(replayed).toMatchObject({ ok: true, value: { redeemedBirthdayBenefitId: null } });
    expect(await redeemBirthdayBenefit(deps, scan())).toEqual({
      ok: false,
      error: { code: "no_birthday_benefit" },
    });
    expect(repository.birthdayRedemptions).toHaveLength(1);
    expect(repository.saved).toHaveLength(0);
  });

  it("refuses without a benefit or once it expired", async () => {
    expect(await redeemBirthdayBenefit(deps, scan())).toEqual({
      ok: false,
      error: { code: "no_birthday_benefit" },
    });
    seed({}, null, benefit);
    now = benefit.expiresAt;
    expect(await redeemBirthdayBenefit(deps, scan())).toEqual({
      ok: false,
      error: { code: "no_birthday_benefit" },
    });
  });
});
