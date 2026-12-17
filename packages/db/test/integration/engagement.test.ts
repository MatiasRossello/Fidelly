import { randomUUID } from "node:crypto";
import {
  campaignDraftSchema,
  countCampaignRecipients,
  enrollCustomer,
  lookupCard,
  redeemBirthdayBenefit,
  sendCampaign,
  type CardId,
} from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase, withAnon } from "../../src/client";
import { DrizzleBirthdayRepository } from "../../src/repositories/birthday-repository";
import { DrizzleCampaignRepository } from "../../src/repositories/campaign-repository";
import { DrizzleEnrollmentRepository } from "../../src/repositories/enrollment-repository";
import { DrizzleStampRepository } from "../../src/repositories/stamp-repository";
import { birthdayBenefits, businesses, cards, outboxEvents } from "../../src/schema";
import { asOwner, businessWithActiveProgram, clock, form, ids, tokens } from "./card-fixture";

const database = getDatabase(inject("supabase").DB_URL);

type Setup = Awaited<ReturnType<typeof businessWithActiveProgram>>;
let setup: Setup;

async function enroll(email: string, overrides: Partial<ReturnType<typeof form>>) {
  const result = await withAnon(database, (tx) =>
    enrollCustomer(
      { enrollment: new DrizzleEnrollmentRepository(tx), clock, ids, tokens },
      { joinCode: setup.joinCode, form: { ...form(email), ...overrides }, platform: "google" },
    ),
  );
  if (!result.ok) throw new Error(result.error.code);
  const [card] = await withServiceRole(database, (tx) =>
    tx
      .select({ id: cards.id, token: cards.publicToken })
      .from(cards)
      .where(sql`${cards.customerId} = (select id from public.customers where email = ${email})`),
  );
  if (card === undefined) throw new Error("no card");
  return { id: card.id as CardId, token: card.token };
}

beforeAll(async () => {
  setup = await businessWithActiveProgram(database, "Café Fase 5");
});

describe("campaigns reach only customers with marketing consent (CLAUDE.md §2.5)", () => {
  it("counts and sends only to consenting customers", async () => {
    await enroll(`si-${randomUUID()}@example.com`, { marketingConsent: true });
    await enroll(`no-${randomUUID()}@example.com`, { marketingConsent: false });
    const audience = {
      businessId: setup.owner.business.id,
      branchId: setup.branch.id,
      tagId: null,
    };
    const counted = await asOwner(database, setup.owner, (tx) =>
      countCampaignRecipients({ campaigns: new DrizzleCampaignRepository(tx) }, audience),
    );
    expect(counted).toEqual({ ok: true, value: 1 });

    const draft = campaignDraftSchema.parse({
      branchId: setup.branch.id,
      tagId: null,
      message: "2x1 el viernes",
    });
    const deps = (tx: Parameters<Parameters<typeof asOwner>[2]>[0]) => ({
      campaigns: new DrizzleCampaignRepository(tx),
      clock,
      ids,
    });
    const sent = await asOwner(database, setup.owner, (tx) =>
      sendCampaign(deps(tx), { businessId: setup.owner.business.id, draft }),
    );
    expect(sent).toMatchObject({ ok: true, value: { recipients: 1 } });
    const again = await asOwner(database, setup.owner, (tx) =>
      sendCampaign(deps(tx), { businessId: setup.owner.business.id, draft }),
    );
    expect(again).toEqual({ ok: false, error: { code: "daily_limit" } });
  });
});

describe("birthday benefits (CLAUDE.md §2.4)", () => {
  it("grants once a year to today's birthdays, then the scanner redeems it once", async () => {
    await withServiceRole(database, (tx) =>
      // The benefit belongs to the business, whatever the program (ADR 0011).
      tx
        .update(businesses)
        .set({ birthdayEnabled: true, birthdayText: "Un café de regalo", birthdayValidDays: 7 })
        .where(eq(businesses.id, setup.owner.business.id)),
    );
    const today = await enroll(`cumple-${randomUUID()}@example.com`, { birthDate: "1990-12-16" });
    const leap = await enroll(`bisiesto-${randomUUID()}@example.com`, { birthDate: "1992-02-29" });
    await enroll(`otro-${randomUUID()}@example.com`, { birthDate: "1990-05-20" });

    const grant = (birthdays: string[], year: number) =>
      withServiceRole(database, (tx) =>
        new DrizzleBirthdayRepository(tx).grant({
          businessId: setup.owner.business.id,
          branchId: setup.branch.id,
          year,
          localDate: `${String(year)}-12-16`,
          birthdays,
          grantedAt: new Date(),
        }),
      );
    expect(await grant(["12-16"], 2026)).toBe(1);
    expect(await grant(["12-16"], 2026)).toBe(0);
    // 28/02/2027: those born on 29/02 celebrate too.
    expect(await grant(["02-28", "02-29"], 2027)).toBe(1);

    const benefits = await withServiceRole(database, (tx) =>
      tx.select().from(birthdayBenefits).where(eq(birthdayBenefits.cardId, leap.id)),
    );
    expect(benefits).toHaveLength(1);
    const events = await withServiceRole(database, (tx) =>
      tx
        .select({ type: outboxEvents.type, payload: outboxEvents.payload })
        .from(outboxEvents)
        .where(sql`${outboxEvents.payload} ->> 'cardId' = ${today.id}`),
    );
    expect(events).toContainEqual(expect.objectContaining({ type: "BirthdayBenefitGranted" }));

    const stampDeps = (tx: Parameters<Parameters<typeof asOwner>[2]>[0]) => ({
      stamps: new DrizzleStampRepository(tx),
      clock,
      ids,
    });
    const scan = {
      businessId: setup.owner.business.id,
      branchId: setup.branch.id,
      publicToken: today.token,
    };
    const looked = await asOwner(database, setup.owner, (tx) => lookupCard(stampDeps(tx), scan));
    expect(looked).toMatchObject({
      ok: true,
      value: { birthdayBenefit: { text: "Un café de regalo" } },
    });
    const redeem = { ...scan, idempotencyKey: randomUUID() };
    const first = await asOwner(database, setup.owner, (tx) =>
      redeemBirthdayBenefit(stampDeps(tx), redeem),
    );
    expect(first).toMatchObject({ ok: true, value: { birthdayBenefit: null } });
    const replay = await asOwner(database, setup.owner, (tx) =>
      redeemBirthdayBenefit(stampDeps(tx), redeem),
    );
    expect(replay.ok).toBe(true);
    const second = await asOwner(database, setup.owner, (tx) =>
      redeemBirthdayBenefit(stampDeps(tx), { ...scan, idempotencyKey: randomUUID() }),
    );
    expect(second).toEqual({ ok: false, error: { code: "no_birthday_benefit" } });
  });
});
