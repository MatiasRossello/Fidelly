import { randomUUID } from "node:crypto";
import { NonRetriableError } from "inngest";
import { describe, expect, it } from "vitest";
import { failureFor, syncEventsFor } from "../src/functions/wallet";

const event = (payload: unknown) => ({
  id: randomUUID(),
  businessId: randomUUID(),
  type: "CardIssued",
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

describe("sync failures", () => {
  it("retries only when the wallet is unavailable", () => {
    expect(failureFor("wallet_unavailable")).not.toBeInstanceOf(NonRetriableError);
    expect(failureFor("wallet_rejected")).toBeInstanceOf(NonRetriableError);
    expect(failureFor("card_not_found")).toBeInstanceOf(NonRetriableError);
  });
});
