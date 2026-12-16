import { randomUUID } from "node:crypto";
import {
  addStamp,
  adjustStamps,
  createTag,
  customerFiltersSchema,
  eraseCustomer,
  periodRange,
  reissuePass,
  setCustomerTag,
  type Card,
  type CustomerFilters,
} from "@fidelly/domain";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, type Transaction } from "../../src/client";
import {
  customerDataExport,
  customerProfile,
  exportCustomers,
  listCustomers,
} from "../../src/queries/customers";
import { insightBranches, insightSeries, insightSummary } from "../../src/queries/insights";
import { DrizzleCustomerErasureRepository } from "../../src/repositories/customer-erasure-repository";
import { DrizzleTagRepository } from "../../src/repositories/tag-repository";
import { DrizzleStampRepository } from "../../src/repositories/stamp-repository";
import {
  asOwner as asOwnerIn,
  businessWithActiveProgram,
  clock,
  enrollAnonymously,
  ids,
  type Owner,
} from "./card-fixture";

const filters = (q: string, extra: Partial<CustomerFilters> = {}): CustomerFilters => ({
  ...customerFiltersSchema.parse({ q }),
  ...extra,
});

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
    const all = await asOwner(owner, (tx) =>
      listCustomers(tx, filters("")).then((page) => page.rows),
    );
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(all[0]).toMatchObject({
      firstName: "Ana",
      branchName: "Sucursal Alta",
      card: { stamps: 0, stampsRequired: 10, status: "in_progress", platform: "google" },
    });
    const found = await asOwner(owner, (tx) =>
      listCustomers(tx, filters(`LISTA-${tag}`)).then((page) => page.rows),
    );
    expect(found.map((customer) => customer.email)).toEqual([`lista-${tag}@example.com`]);
    const byName = await asOwner(owner, (tx) =>
      listCustomers(tx, filters("ana pér")).then((page) => page.rows),
    );
    expect(byName.length).toBeGreaterThanOrEqual(2);
    // Wildcards are searched literally.
    expect(
      await asOwner(owner, (tx) => listCustomers(tx, filters("%")).then((page) => page.rows)),
    ).toEqual([]);
  });

  it("another business sees none of them", async () => {
    const seen = await asOwner(other, (tx) =>
      listCustomers(tx, filters(`lista-${tag}`)).then((page) => page.rows),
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

  it("filters by tag, consent and card, sorts and paginates in the database", async () => {
    const one = await enroll(`filtro-a-${tag}@example.com`);
    await enroll(`filtro-b-${tag}@example.com`);
    const vip = await asOwner(owner, (tx) =>
      createTag(
        { tags: new DrizzleTagRepository(tx), ids },
        { businessId: owner.business.id, name: `VIP ${tag}` },
      ),
    );
    if (!vip.ok) throw new Error(vip.error.code);
    const tagged = await asOwner(owner, (tx) =>
      setCustomerTag(
        { tags: new DrizzleTagRepository(tx) },
        {
          businessId: owner.business.id,
          customerId: one.customerId,
          tagId: vip.value.id,
          tagged: true,
        },
      ),
    );
    expect(tagged).toEqual({ ok: true, value: { changed: true } });

    const page = await asOwner(owner, (tx) =>
      listCustomers(tx, filters(`filtro-`, { tag: vip.value.id })),
    );
    expect(page.total).toBe(1);
    expect(page.rows[0]).toMatchObject({
      email: `filtro-a-${tag}@example.com`,
      tags: [`VIP ${tag}`],
      marketingConsent: true,
    });
    // Every sign-up of the fixture consents: "without consent" finds none of them.
    const noConsent = await asOwner(owner, (tx) =>
      listCustomers(tx, filters(`filtro-`, { consent: "no" })),
    );
    expect(noConsent.total).toBe(0);
    const noCard = await asOwner(owner, (tx) =>
      listCustomers(tx, filters(`filtro-`, { card: "none" })),
    );
    expect(noCard.total).toBe(0);
    const oldest = await asOwner(owner, (tx) =>
      listCustomers(tx, filters(`filtro-`, { sort: "oldest" })),
    );
    expect(oldest.rows.map((row) => row.email)).toEqual([
      `filtro-a-${tag}@example.com`,
      `filtro-b-${tag}@example.com`,
    ]);
    const second = await asOwner(owner, (tx) => listCustomers(tx, filters(`filtro-`, { page: 2 })));
    expect(second).toEqual({ rows: [], total: 2 });
    // The tag of one business means nothing to another.
    const foreign = await asOwner(other, (tx) =>
      listCustomers(tx, filters("", { tag: vip.value.id })),
    );
    expect(foreign.total).toBe(0);
    expect(await asOwner(other, (tx) => exportCustomers(tx, filters(`filtro-`)))).toEqual([]);
  });

  it("exports one customer's data; another business gets nothing", async () => {
    const card = await enroll(`datos-${tag}@example.com`);
    const data = await asOwner(owner, (tx) => customerDataExport(tx, card.customerId));
    expect(data).toMatchObject({
      customer: {
        email: `datos-${tag}@example.com`,
        birthDate: "1990-05-20",
        privacyTextVersion: "2026-12-15",
      },
      cards: [{ program: "Diez cafés", stamps: 0, wallet: "google", history: [] }],
    });
    expect(await asOwner(other, (tx) => customerDataExport(tx, card.customerId))).toBeNull();
  });

  it("erases a customer: personal data gone, card voided, event queued, totals kept", async () => {
    const card = await enroll(`borrar-${tag}@example.com`);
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
    const range = periodRange("30d", new Date(Date.now() + 60_000));
    const scope = { range, branchId: null, timeZone: "America/Argentina/Buenos_Aires" };
    const before = await asOwner(owner, (tx) => insightSummary(tx, scope));

    // Another business cannot erase it.
    const foreign = await asOwner(other, (tx) =>
      eraseCustomer(
        { erasure: new DrizzleCustomerErasureRepository(tx), clock, ids },
        { businessId: other.business.id, customerId: card.customerId },
      ),
    );
    expect(foreign).toEqual({ ok: false, error: { code: "customer_not_found" } });

    const erased = await asOwner(owner, (tx) =>
      eraseCustomer(
        { erasure: new DrizzleCustomerErasureRepository(tx), clock, ids },
        { businessId: owner.business.id, customerId: card.customerId },
      ),
    );
    expect(erased.ok).toBe(true);
    const [row] = await database.execute(
      sql`select first_name, email, birth_date, erased_at, (select status from public.cards where id = ${card.id}) as status,
        (select count(*)::int from public.outbox_events where type = 'CustomerErased' and payload->>'customerId' = ${card.customerId}) as events,
        (select count(*)::int from public.stamp_events where card_id = ${card.id}) as history
        from public.customers where id = ${card.customerId}`,
    );
    expect(row).toMatchObject({
      first_name: null,
      email: null,
      birth_date: null,
      status: "voided",
      events: 1,
      history: 1,
    });
    expect(row?.erased_at).not.toBeNull();
    expect(await asOwner(owner, (tx) => customerProfile(tx, card.customerId))).toBeNull();
    expect((await asOwner(owner, (tx) => listCustomers(tx, filters(`borrar-${tag}`)))).total).toBe(
      0,
    );

    const after = await asOwner(owner, (tx) => insightSummary(tx, scope));
    expect(after.customersTotal).toBe(before.customersTotal);
    expect(after.stampsGiven).toBe(before.stampsGiven);
    expect(after.cardsGoogle).toBe(before.cardsGoogle - 1);

    const again = await asOwner(owner, (tx) =>
      eraseCustomer(
        { erasure: new DrizzleCustomerErasureRepository(tx), clock, ids },
        { businessId: owner.business.id, customerId: card.customerId },
      ),
    );
    expect(again).toEqual({ ok: false, error: { code: "already_erased" } });
  });

  it("the owner cannot edit a customer's data other than by erasing it", async () => {
    const card = await enroll(`editar-${tag}@example.com`);
    await expect(
      asOwner(owner, (tx) =>
        tx.execute(
          sql`update public.customers set email = 'otro@example.com' where id = ${card.customerId}`,
        ),
      ),
    ).rejects.toThrow();
  });
});

describe("Resumen and Analíticas count in Postgres (CLAUDE.md §7)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  const tz = "America/Argentina/Buenos_Aires";

  it("counts a seeded business exactly, and nothing of another one", async () => {
    const { owner, joinCode, branch } = await businessWithActiveProgram(database, "Café Números");
    const { owner: stranger } = await businessWithActiveProgram(database, "Café Ajeno");
    const asOwner = <T>(who: Owner, work: (tx: Transaction) => Promise<T>) =>
      asOwnerIn(database, who, work);
    const seed = async (email: string, platform: "apple" | "google") => {
      const enrolled = await enrollAnonymously(database, joinCode, email, platform);
      if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("sign-up failed");
      return enrolled.value.card;
    };
    const stamp = (card: Card) =>
      asOwner(owner, (tx) =>
        addStamp(
          { stamps: new DrizzleStampRepository(tx), clock, ids },
          {
            businessId: owner.business.id,
            branchId: branch.id,
            publicToken: card.publicToken,
            idempotencyKey: randomUUID(),
          },
        ),
      );
    const suffix = randomUUID().slice(0, 8);
    const a = await seed(`n1-${suffix}@example.com`, "google");
    const b = await seed(`n2-${suffix}@example.com`, "google");
    await seed(`n3-${suffix}@example.com`, "apple");
    // a comes back: two scans (the first one moved an hour back so the minimum time is met).
    await stamp(a);
    await database.execute(
      sql`update public.stamp_events set created_at = created_at - interval '1 hour' where card_id = ${a.id}`,
    );
    await database.execute(
      sql`update public.cards set last_stamp_at = last_stamp_at - interval '1 hour' where id = ${a.id}`,
    );
    await stamp(a);
    await stamp(b);
    await asOwner(owner, (tx) =>
      adjustStamps(
        { stamps: new DrizzleStampRepository(tx), clock, ids },
        {
          businessId: owner.business.id,
          cardId: b.id,
          idempotencyKey: randomUUID(),
          adjustment: { delta: 2, reason: "Compensación" },
        },
      ),
    );

    const range = periodRange("30d", new Date(Date.now() + 60_000));
    const summary = await asOwner(owner, (tx) =>
      insightSummary(tx, { range, branchId: null, timeZone: tz }),
    );
    expect(summary).toEqual({
      customersTotal: 3,
      customersNew: 3,
      cardsApple: 1,
      cardsGoogle: 2,
      stampsGiven: 3,
      manualAdjustments: 1,
      rewardsRedeemed: 0,
      activeCards30d: 2,
      stampedCards: 2,
      returningCards: 1,
    });
    const byBranch = await asOwner(owner, (tx) =>
      insightSummary(tx, { range, branchId: branch.id, timeZone: tz }),
    );
    expect(byBranch).toEqual(summary);

    const series = await asOwner(owner, (tx) =>
      insightSeries(tx, { range, branchId: null, timeZone: tz }),
    );
    expect(series.length).toBeGreaterThanOrEqual(30);
    expect(series.reduce((sum, point) => sum + point.stamps, 0)).toBe(3);
    expect(series.reduce((sum, point) => sum + point.signups, 0)).toBe(3);
    expect(await asOwner(owner, (tx) => insightBranches(tx, range))).toEqual([
      { branchId: branch.id, name: "Sucursal Alta", signups: 3, stamps: 3, redemptions: 0 },
    ]);

    const strangerSees = await asOwner(stranger, (tx) =>
      insightSummary(tx, { range, branchId: branch.id, timeZone: tz }),
    );
    expect(strangerSees.customersTotal).toBe(0);
    expect(strangerSees.stampsGiven).toBe(0);
  });
});
