import { randomUUID } from "node:crypto";
import { confirmBranchLocation, presenceChanges, updateBranch, type CardId } from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase } from "../../src/client";
import { applyPresenceChanges, presenceCandidates } from "../../src/queries/engagement-jobs";
import { DrizzlePassContentSource } from "../../src/queries/pass-content";
import { cards, outboxEvents, programs } from "../../src/schema";
import {
  asOwner,
  branchDetails,
  businessWithActiveProgram,
  enrollAnonymously,
  ownerDeps,
} from "./card-fixture";

const database = getDatabase(inject("supabase").DB_URL);
let setup: Awaited<ReturnType<typeof businessWithActiveProgram>>;
let cardId: CardId;

// Every day 09:00–18:00 on Buenos Aires time (UTC-3).
const hours = Array.from({ length: 7 }, () => [{ opens: "09:00", closes: "18:00" }]);
const at = (localTime: string) => new Date(`2026-12-16T${localTime}:00-03:00`);

/** One run of the proximity job at `now`, limited to this test's branch. */
async function runProximity(now: Date) {
  await withServiceRole(database, async (tx) => {
    const mine = (await presenceCandidates(tx)).filter(
      (candidate) => candidate.branchId === setup.branch.id,
    );
    await applyPresenceChanges(tx, presenceChanges(mine, now), now);
  });
  return withServiceRole(database, (tx) => new DrizzlePassContentSource(tx).load(cardId));
}

beforeAll(async () => {
  setup = await businessWithActiveProgram(database, "Café Cercanía");
  const businessId = setup.owner.business.id;
  await asOwner(database, setup.owner, async (tx) => {
    const updated = await updateBranch(ownerDeps(tx), {
      businessId,
      branchId: setup.branch.id,
      details: { ...branchDetails, hours },
    });
    if (!updated.ok) throw new Error(updated.error.code);
    const located = await confirmBranchLocation(ownerDeps(tx), {
      businessId,
      branchId: setup.branch.id,
      coordinates: { latitude: -34.5889, longitude: -58.4101 },
    });
    if (!located.ok) throw new Error(located.error.code);
  });
  await withServiceRole(database, (tx) =>
    tx
      .update(programs)
      .set({ proximityEnabled: true, proximityText: "¡Pasá por tu café!" })
      .where(eq(programs.id, setup.program.id)),
  );
  const enrolled = await enrollAnonymously(
    database,
    setup.joinCode,
    `geo-${randomUUID()}@example.com`,
  );
  if (!enrolled.ok) throw new Error(enrolled.error.code);
  const [card] = await withServiceRole(database, (tx) =>
    tx.select({ id: cards.id }).from(cards).where(eq(cards.branchId, setup.branch.id)),
  );
  cardId = card?.id as CardId;
});

describe("nearby notice only during opening hours (CLAUDE.md §2.6)", () => {
  it("puts the location on the pass at opening and removes it at closing", async () => {
    expect((await runProximity(at("08:55")))?.branch.location).toBeNull();

    const open = await runProximity(at("09:00"));
    expect(open?.branch.location).toMatchObject({ latitude: -34.5889, longitude: -58.4101 });
    expect((await runProximity(at("12:00")))?.branch.location).not.toBeNull();

    expect((await runProximity(at("18:00")))?.branch.location).toBeNull();
  });

  it("takes the location off when the business is suspended while open", async () => {
    expect((await runProximity(at("10:00")))?.branch.location).not.toBeNull();
    await withServiceRole(database, (tx) =>
      tx.execute(
        sql`update public.businesses set status = 'suspended' where id = ${setup.owner.business.id}`,
      ),
    );
    expect((await runProximity(at("10:05")))?.branch.location).toBeNull();
    await withServiceRole(database, (tx) =>
      tx.execute(
        sql`update public.businesses set status = 'active' where id = ${setup.owner.business.id}`,
      ),
    );
  });

  it("leaves one BranchPresenceChanged event per opening and closing", async () => {
    const events = await withServiceRole(database, (tx) =>
      tx
        .select({ payload: outboxEvents.payload })
        .from(outboxEvents)
        .where(
          sql`${outboxEvents.type} = 'BranchPresenceChanged' and ${outboxEvents.payload} ->> 'branchId' = ${setup.branch.id}`,
        )
        .orderBy(outboxEvents.occurredAt),
    );
    // By simulated time: opens 09:00, closes 18:00; reopens 10:00, suspended 10:05.
    expect(events.map((event) => event.payload)).toEqual([
      { branchId: setup.branch.id, published: true },
      { branchId: setup.branch.id, published: true },
      { branchId: setup.branch.id, published: false },
      { branchId: setup.branch.id, published: false },
    ]);
  });
});
