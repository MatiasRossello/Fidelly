import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, inject, it } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase } from "../../src/client";
import {
  claimPendingEvents,
  markEventsProcessed,
  recordJobFailure,
} from "../../src/queries/outbox";
import { jobFailures } from "../../src/schema";
import { businessWithActiveProgram, enrollAnonymously } from "./card-fixture";

const ofCard = (cardId: string) => (event: { payload: unknown }) =>
  (event.payload as { cardId?: string }).cardId === cardId;

describe("outbox dispatch queries (service_role, CLAUDE.md §4.3)", () => {
  const database = getDatabase(inject("supabase").DB_URL);

  it("claims pending events once, skipping rows another dispatcher holds", async () => {
    const { joinCode } = await businessWithActiveProgram(database, "Café Outbox");
    const enrolled = await enrollAnonymously(database, joinCode, `o-${randomUUID()}@example.com`);
    if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("not issued");
    const cardId = enrolled.value.card.id;

    await withServiceRole(database, async (first) => {
      const claimed = await claimPendingEvents(first, ["CardIssued"], 1000);
      expect(claimed.filter(ofCard(cardId))).toHaveLength(1);
      // While the first transaction holds the lock, a second dispatcher does not see the event.
      const concurrent = await withServiceRole(database, (second) =>
        claimPendingEvents(second, ["CardIssued"], 1000),
      );
      expect(concurrent.filter(ofCard(cardId))).toEqual([]);
      await markEventsProcessed(
        first,
        claimed.filter(ofCard(cardId)).map((event) => event.id),
        new Date(),
      );
    });

    const after = await withServiceRole(database, (tx) =>
      claimPendingEvents(tx, ["CardIssued"], 1000),
    );
    expect(after.filter(ofCard(cardId))).toEqual([]);
  });

  it("only claims the requested event types", async () => {
    const claimed = await withServiceRole(database, (tx) =>
      claimPendingEvents(tx, ["NoSuchEvent"], 10),
    );
    expect(claimed).toEqual([]);
  });

  it("records a job that ran out of retries", async () => {
    const job = `wallet/sync-card-${randomUUID()}`;
    await withServiceRole(database, (tx) =>
      recordJobFailure(tx, {
        businessId: null,
        job,
        payload: { cardId: "x" },
        error: "wallet_rejected",
        attempts: 6,
      }),
    );
    const rows = await withServiceRole(database, (tx) =>
      tx.select().from(jobFailures).where(eq(jobFailures.job, job)),
    );
    expect(rows).toMatchObject([{ error: "wallet_rejected", attempts: 6, resolvedAt: null }]);
  });
});
