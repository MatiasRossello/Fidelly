import { randomUUID } from "node:crypto";
import { NonRetriableError } from "inngest";
import { describe, expect, it } from "vitest";
import { changedPrograms, failureFor, syncEventsFor } from "../src/functions/wallet";

const event = (payload: unknown, type = "CardIssued") => ({
  id: randomUUID(),
  businessId: randomUUID(),
  type,
  payload,
});

describe("outbox dispatch", () => {
  it("turns each CardIssued with a platform into one sync keyed by the event id", () => {
    const cardId = randomUUID();
    const issued = event({ cardId, programId: randomUUID(), platform: "google" });
    expect(syncEventsFor([issued])).toEqual([
      {
        id: `sync-card-${issued.id}`,
        name: "wallet/sync-card",
        data: {
          eventId: issued.id,
          businessId: issued.businessId,
          cardId,
          platform: "google",
          notify: false,
        },
      },
    ]);
  });

  it("alerts on stamps and redemptions, silently updates adjustments (CLAUDE.md §2.3)", () => {
    const cardId = randomUUID();
    const notifyOf = (type: string) =>
      syncEventsFor([event({ cardId, platform: "apple", stamps: 1 }, type)])[0]?.data.notify;
    expect(notifyOf("StampAdded")).toBe(true);
    expect(notifyOf("RewardRedeemed")).toBe(true);
    expect(notifyOf("StampsAdjusted")).toBe(false);
    expect(syncEventsFor([event({ cardId, platform: "google" }, "SomethingElse")])).toEqual([]);
  });

  it("voids every wallet card of an erased customer, silently (CLAUDE.md §2.7)", () => {
    const [google, apple] = [randomUUID(), randomUUID()];
    const erased = event(
      {
        customerId: randomUUID(),
        cards: [
          { cardId: google, platform: "google" },
          { cardId: apple, platform: "apple" },
          { cardId: randomUUID(), platform: null },
        ],
      },
      "CustomerErased",
    );
    expect(
      syncEventsFor([erased]).map((sync) => [sync.id, sync.data.platform, sync.data.notify]),
    ).toEqual([
      [`sync-card-${erased.id}-${google}`, "google", false],
      [`sync-card-${erased.id}-${apple}`, "apple", false],
    ]);
    expect(syncEventsFor([event({ cards: "nope" }, "CustomerErased")])).toEqual([]);
  });

  it("skips cards without a platform and malformed payloads", () => {
    expect(
      syncEventsFor([event({ cardId: randomUUID(), platform: null }), event({ nope: true })]),
    ).toEqual([]);
  });
});

describe("design changes", () => {
  it("syncs every card of the program in a wallet, silently, one job per event and card", () => {
    const programId = randomUUID();
    const changed = event({ programId }, "ProgramDesignChanged");
    const google = randomUUID();
    const apple = randomUUID();
    const cards = new Map([
      [
        programId,
        [
          { id: google, platform: "google" as const },
          { id: apple, platform: "apple" as const },
        ],
      ],
    ]);
    expect(changedPrograms([changed, changed])).toEqual([programId]);
    expect(syncEventsFor([changed], cards)).toEqual([
      {
        id: `sync-card-${changed.id}-${google}`,
        name: "wallet/sync-card",
        data: {
          eventId: changed.id,
          businessId: changed.businessId,
          cardId: google,
          platform: "google",
          notify: false,
        },
      },
      {
        id: `sync-card-${changed.id}-${apple}`,
        name: "wallet/sync-card",
        data: {
          eventId: changed.id,
          businessId: changed.businessId,
          cardId: apple,
          platform: "apple",
          notify: false,
        },
      },
    ]);
  });
});

describe("sync failures", () => {
  it("retries only when the wallet is unavailable", () => {
    expect(failureFor("wallet_unavailable")).not.toBeInstanceOf(NonRetriableError);
    expect(failureFor("wallet_rejected")).toBeInstanceOf(NonRetriableError);
    expect(failureFor("card_not_found")).toBeInstanceOf(NonRetriableError);
  });
});
