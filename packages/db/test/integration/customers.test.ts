import { randomUUID } from "node:crypto";
import { addStamp, reissuePass, type Card } from "@fidelly/domain";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, type Transaction } from "../../src/client";
import { customerProfile, listCustomers } from "../../src/queries/customers";
import { DrizzleStampRepository } from "../../src/repositories/stamp-repository";
import {
  asOwner as asOwnerIn,
  businessWithActiveProgram,
  clock,
  enrollAnonymously,
  ids,
  type Owner,
} from "./card-fixture";

describe("customers in the panel (CLAUDE.md §7, Clientes)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Owner;
  let other: Owner;
  let joinCode: string;
  let branchId: string;
  const tag = randomUUID().slice(0, 8);

  const asOwner = <T>(who: Owner, work: (tx: Transaction) => Promise<T>) =>
    asOwnerIn(database, who, work);

  async function enroll(email: string): Promise<Card> {
    const enrolled = await enrollAnonymously(database, joinCode, email);
    if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("sign-up failed");
    return enrolled.value.card;
  }

  beforeAll(async () => {
    let branch;
    ({ owner, joinCode, branch } = await businessWithActiveProgram(database, "Café Clientes"));
    branchId = branch.id;
    ({ owner: other } = await businessWithActiveProgram(database, "Café Otro"));
  });

  it("lists the newest customers with their card, and searches name or email", async () => {
    await enroll(`lista-${tag}@example.com`);
    await enroll(`otra-${tag}@example.com`);
    const all = await asOwner(owner, (tx) => listCustomers(tx, { search: "", limit: 50 }));
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(all[0]).toMatchObject({
      firstName: "Ana",
      branchName: "Sucursal Alta",
      card: { stamps: 0, stampsRequired: 10, status: "in_progress", platform: "google" },
    });
    const found = await asOwner(owner, (tx) =>
      listCustomers(tx, { search: `LISTA-${tag}`, limit: 50 }),
    );
    expect(found.map((customer) => customer.email)).toEqual([`lista-${tag}@example.com`]);
    const byName = await asOwner(owner, (tx) =>
      listCustomers(tx, { search: "ana pér", limit: 50 }),
    );
    expect(byName.length).toBeGreaterThanOrEqual(2);
    // Wildcards are searched literally.
    expect(await asOwner(owner, (tx) => listCustomers(tx, { search: "%", limit: 50 }))).toEqual([]);
  });

  it("another business sees none of them", async () => {
    const seen = await asOwner(other, (tx) =>
      listCustomers(tx, { search: `lista-${tag}`, limit: 50 }),
    );
    expect(seen).toEqual([]);
  });

  it("shows the profile with the card and its history; null for another business", async () => {
    const card = await enroll(`ficha-${tag}@example.com`);
    await asOwner(owner, (tx) =>
      addStamp(
        { stamps: new DrizzleStampRepository(tx), clock, ids },
        {
          businessId: owner.business.id,
          branchId: branchId as Card["branchId"],
          publicToken: card.publicToken,
          idempotencyKey: randomUUID(),
        },
      ),
    );
    const profile = await asOwner(owner, (tx) => customerProfile(tx, card.customerId));
    expect(profile).toMatchObject({
      email: `ficha-${tag}@example.com`,
      birthDate: "1990-05-20",
      branch: { name: "Sucursal Alta", timezone: "America/Argentina/Buenos_Aires" },
      card: { id: card.id, stamps: 1, cycle: 1, programName: "Diez cafés", stampsRequired: 10 },
      history: [{ kind: "scan", delta: 1, cycle: 1, reason: null }],
    });
    expect(await asOwner(other, (tx) => customerProfile(tx, card.customerId))).toBeNull();
  });

  it("reissues the card on the other wallet, keeping its stamps", async () => {
    const card = await enroll(`reemision-${tag}@example.com`);
    const moved = await asOwner(owner, (tx) =>
      reissuePass(
        { stamps: new DrizzleStampRepository(tx) },
        { businessId: owner.business.id, cardId: card.id, platform: "apple" },
      ),
    );
    expect(moved).toMatchObject({ ok: true, value: { after: { platform: "apple" } } });
    const profile = await asOwner(owner, (tx) => customerProfile(tx, card.customerId));
    expect(profile?.card?.platform).toBe("apple");
  });
});
