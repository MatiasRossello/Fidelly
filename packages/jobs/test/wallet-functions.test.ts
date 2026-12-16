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
        data: { eventId: issued.id, businessId: issued.businessId, cardId, platform: "google" },
      },
    ]);
  });

  it("skips cards without a platform and malformed payloads", () => {
    expect(
      syncEventsFor([event({ cardId: randomUUID(), platform: null }), event({ nope: true })]),
    ).toEqual([]);
  });
});

describe("design changes", () => {
  it("sync every Google card of the program, one idempotent job per event and card", () => {
    const programId = randomUUID();
    const changed = event({ programId }, "ProgramDesignChanged");
    const google = randomUUID();
    const cards = new Map([
      [
        programId,
        [
          { id: google, platform: "google" as const },
          { id: randomUUID(), platform: "apple" as const },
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
