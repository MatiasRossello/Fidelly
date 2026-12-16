import { randomUUID } from "node:crypto";
import { cardIdSchema, type Card } from "@fidelly/domain";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase } from "../../src/client";
import { appleDevicesOf, forgetAppleDevice } from "../../src/queries/apple-devices";
import { DrizzleNotificationLedger } from "../../src/repositories/notification-ledger";
import { applePasses, appleRegistrations } from "../../src/schema";
import { businessWithActiveProgram, enrollAnonymously } from "./card-fixture";

describe("notification counter and Apple devices (CLAUDE.md §2.5, §4.4)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let joinCode: string;

  async function newCard(): Promise<Card> {
    const enrolled = await enrollAnonymously(database, joinCode, `n-${randomUUID()}@example.com`);
    if (!enrolled.ok || enrolled.value.kind !== "issued") throw new Error("sign-up failed");
    return enrolled.value.card;
  }

  const claim = (card: Card, eventId = randomUUID(), since = new Date(Date.now() - 86_400_000)) =>
    withServiceRole(database, (tx) =>
      new DrizzleNotificationLedger(tx).claim({
        eventId,
        cardId: cardIdSchema.parse(card.id),
        platform: "google",
        limit: 3,
        since,
      }),
    );

  beforeAll(async () => {
    ({ joinCode } = await businessWithActiveProgram(database, "Café Avisos"));
  });

  it("allows 3 notifications per pass in the window; a retried event keeps its claim", async () => {
    const card = await newCard();
    const first = randomUUID();
    expect(await claim(card, first)).toBe(true);
    expect(await claim(card)).toBe(true);
    expect(await claim(card)).toBe(true);
    expect(await claim(card)).toBe(false);
    expect(await claim(card, first)).toBe(true);
    // Older notifications fall out of the window.
    expect(await claim(card, randomUUID(), new Date(Date.now() + 1000))).toBe(true);
  });

  it("five syncs at the same time get exactly three notifications", async () => {
    const card = await newCard();
    const answers = await Promise.all(Array.from({ length: 5 }, () => claim(card)));
    expect(answers.filter(Boolean)).toHaveLength(3);
  });

  it("lists the devices of a card and forgets one APNs rejected", async () => {
    const card = await newCard();
    const serialNumber = randomUUID().replaceAll("-", "");
    await database.insert(applePasses).values({
      cardId: card.id,
      businessId: card.businessId,
      serialNumber,
      authTokenHash: Buffer.alloc(32),
    });
    await database.insert(appleRegistrations).values([
      { deviceLibraryId: "device-one", serialNumber, businessId: card.businessId, pushToken: "a1" },
      { deviceLibraryId: "device-two", serialNumber, businessId: card.businessId, pushToken: "b2" },
    ]);
    const devices = await withServiceRole(database, (tx) => appleDevicesOf(tx, card.id));
    expect(devices.map((device) => device.pushToken).sort()).toEqual(["a1", "b2"]);

    const [gone] = devices.filter((device) => device.pushToken === "a1");
    if (gone === undefined) throw new Error("device missing");
    await withServiceRole(database, (tx) => forgetAppleDevice(tx, gone));
    const left = await withServiceRole(database, (tx) => appleDevicesOf(tx, card.id));
    expect(left.map((device) => device.deviceLibraryId)).toEqual(["device-two"]);
  });
});
