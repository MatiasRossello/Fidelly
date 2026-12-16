import { createHash, randomUUID } from "node:crypto";
import { cardIdSchema, type ApplePassRecord, type CardId } from "@fidelly/domain";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase } from "../../src/client";
import { DrizzlePassContentSource } from "../../src/queries/pass-content";
import { cardsInWallets, touchApplePasses } from "../../src/queries/program-cards";
import { DrizzleApplePassRegistry } from "../../src/repositories/apple-pass-registry";
import { applePasses, cards } from "../../src/schema";
import { asOwner, businessWithActiveProgram, enrollAnonymously, type Owner } from "./card-fixture";

const hashOf = (value: string) => new Uint8Array(createHash("sha256").update(value).digest());

describe("Apple passes and device registrations (service_role, CLAUDE.md §4.4)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Owner;
  let cardId: CardId;
  let pass: ApplePassRecord;

  const asService = <T>(work: (registry: DrizzleApplePassRegistry) => Promise<T>) =>
    withServiceRole(database, (tx) => work(new DrizzleApplePassRegistry(tx)));

  beforeAll(async () => {
    const setup = await businessWithActiveProgram(database, "Café Manzana");
    owner = setup.owner;
    const enrolled = await enrollAnonymously(
      database,
      setup.joinCode,
      `ios-${randomUUID()}@example.com`,
      "apple",
    );
    if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("not issued");
    cardId = cardIdSchema.parse(enrolled.value.card.id);
    pass = await asService((registry) =>
      registry.ensure({
        cardId,
        businessId: owner.business.id,
        serialNumber: randomUUID().replaceAll("-", ""),
        authTokenHash: hashOf("token-1"),
      }),
    );
  });

  it("creates the pass once per card; a second ensure keeps the first serial and hash", async () => {
    const again = await asService((registry) =>
      registry.ensure({
        cardId,
        businessId: owner.business.id,
        serialNumber: randomUUID().replaceAll("-", ""),
        authTokenHash: hashOf("token-2"),
      }),
    );
    expect(again.serialNumber).toBe(pass.serialNumber);
    expect(Buffer.from(again.authTokenHash).equals(Buffer.from(hashOf("token-1")))).toBe(true);
    const found = await asService((registry) => registry.findBySerial(pass.serialNumber));
    expect(found).toEqual(pass);
  });

  it("registers devices (created, then updated push token) and lists updated serials", async () => {
    const register = (device: string, pushToken: string) =>
      asService((registry) =>
        registry.register({
          deviceLibraryId: device,
          serialNumber: pass.serialNumber,
          businessId: owner.business.id,
          pushToken,
        }),
      );
    expect(await register("device-a", "push-1")).toBe("created");
    expect(await register("device-a", "push-2")).toBe("updated");
    expect(await register("device-b", "push-3")).toBe("created");
    const tokens = await asService((registry) => registry.pushTokens(pass.serialNumber));
    expect([...tokens].sort()).toEqual(["push-2", "push-3"]);

    const all = await asService((registry) => registry.serialsUpdatedSince("device-a", null));
    expect(all).toEqual({ serialNumbers: [pass.serialNumber], lastUpdated: pass.updatedAt });
    const none = await asService((registry) =>
      registry.serialsUpdatedSince("device-a", pass.updatedAt),
    );
    expect(none).toEqual({ serialNumbers: [], lastUpdated: null });
  });

  it("counts remaining devices on unregister and marks the card removed", async () => {
    const left = await asService((registry) => registry.unregister("device-a", pass.serialNumber));
    expect(left).toEqual({ remaining: 1 });
    const last = await asService((registry) => registry.unregister("device-b", pass.serialNumber));
    expect(last).toEqual({ remaining: 0 });
    const at = new Date("2026-12-15T15:00:00Z");
    await asService((registry) => registry.markRemovedFromWallet(cardId, at));
    const [card] = await asOwner(database, owner, (tx) =>
      tx.select({ removed: cards.walletRemovedAt }).from(cards).where(eq(cards.id, cardId)),
    );
    expect(card?.removed).toEqual(at);

    // Added back to an iPhone: no longer counted as removed.
    await asService((registry) =>
      registry.register({
        deviceLibraryId: "device-c",
        serialNumber: pass.serialNumber,
        businessId: owner.business.id,
        pushToken: "push-c",
      }),
    );
    const [back] = await asOwner(database, owner, (tx) =>
      tx.select({ removed: cards.walletRemovedAt }).from(cards).where(eq(cards.id, cardId)),
    );
    expect(back?.removed).toBeNull();
  });

  it("owners see their pass but never the token hash nor the push tokens", async () => {
    const visible = await asOwner(database, owner, (tx) =>
      tx
        .select({ serial: applePasses.serialNumber })
        .from(applePasses)
        .where(eq(applePasses.cardId, cardId)),
    );
    expect(visible).toEqual([{ serial: pass.serialNumber }]);
    await expect(
      asOwner(database, owner, (tx) =>
        tx.select({ hash: applePasses.authTokenHash }).from(applePasses),
      ),
    ).rejects.toThrow();
  });

  it("loads what the pass shows in one query", async () => {
    const content = await withServiceRole(database, (tx) =>
      new DrizzlePassContentSource(tx).load(cardId),
    );
    expect(content).toMatchObject({
      card: { id: cardId, stamps: 0, cycle: 1, status: "in_progress" },
      holderName: "Ana Pérez",
      businessName: "Café Manzana",
      logoPath: null,
      program: { name: "Diez cafés", stampsRequired: 10 },
      branch: { name: "Sucursal Alta", location: null },
    });
    const missing = await withServiceRole(database, (tx) =>
      new DrizzlePassContentSource(tx).load(cardIdSchema.parse(randomUUID())),
    );
    expect(missing).toBeNull();
  });

  it("a design change finds the program's cards in wallets and marks their Apple passes", async () => {
    const [row] = await asOwner(database, owner, (tx) =>
      tx.select({ programId: cards.programId }).from(cards).where(eq(cards.id, cardId)),
    );
    const programId = row?.programId ?? "";
    const before = await asService((registry) => registry.findBySerial(pass.serialNumber));
    const at = new Date(Date.now() + 60_000);
    const found = await withServiceRole(database, async (tx) => {
      const inWallets = await cardsInWallets(tx, programId);
      await touchApplePasses(tx, [cardId], at);
      return inWallets;
    });
    expect(found).toContainEqual({ id: cardId, platform: "apple" });
    const after = await asService((registry) => registry.findBySerial(pass.serialNumber));
    expect(after?.updatedAt).toEqual(at);
    expect(after?.updatedAt.getTime()).toBeGreaterThan(before?.updatedAt.getTime() ?? 0);
  });
});
