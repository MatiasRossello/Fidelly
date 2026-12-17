import { randomUUID } from "node:crypto";
import { archiveProgram, findSignupBranch, type Branch, type Program } from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withAnon, type Transaction } from "../../src/client";
import { programJoinCode } from "../../src/queries/join-code";
import { DrizzleEnrollmentRepository } from "../../src/repositories/enrollment-repository";
import { DrizzleProgramUsage } from "../../src/repositories/program-repository";
import { cards, customers } from "../../src/schema";
import {
  asOwner as asOwnerIn,
  businessWithActiveProgram,
  enrollAnonymously,
  ownerDeps,
  type Owner,
} from "./card-fixture";
import { ownerWithBusiness } from "./helpers";

describe("anonymous sign-up against the real database (ADR 0007)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Owner;
  let other: Owner;
  let branch: Branch;
  let program: Program;
  let joinCode: string;

  const asOwner = <T>(who: Owner, work: (tx: Transaction) => Promise<T>) =>
    asOwnerIn(database, who, work);
  const enroll = (email: string) => enrollAnonymously(database, joinCode, email);

  beforeAll(async () => {
    ({ owner, branch, program, joinCode } = await businessWithActiveProgram(database, "Café Alta"));
    other = await ownerWithBusiness("Café Ajeno");
  });

  it("shows the sign-up page with the brand, the branch and its active program", async () => {
    const signup = await withAnon(database, (tx) =>
      findSignupBranch(new DrizzleEnrollmentRepository(tx), joinCode),
    );
    expect(signup?.business).toMatchObject({ id: owner.business.id, name: "Café Alta" });
    expect(signup?.branch).toMatchObject({ id: branch.id, name: "Sucursal Alta" });
    expect(signup?.program).toEqual(program);
  });

  it("issues a card once; the same email again answers existing and writes nothing", async () => {
    const email = `ana-${randomUUID()}@example.com`;
    const first = await enroll(email);
    expect(first.ok && first.value.kind).toBe("issued");
    const again = await enroll(email.toUpperCase());
    expect(again).toEqual({ ok: true, value: { kind: "existing" } });

    const stored = await asOwner(owner, (tx) =>
      tx
        .select({ id: customers.id, marketing: customers.marketingTextVersion })
        .from(customers)
        .where(eq(customers.email, email)),
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]?.marketing).not.toBeNull();
    const issued = await asOwner(owner, (tx) =>
      tx
        .select()
        .from(cards)
        .where(eq(cards.customerId, stored[0]?.id ?? "")),
    );
    expect(issued).toMatchObject([
      { stamps: 0, cycle: 1, status: "in_progress", platform: "google" },
    ]);
    // Owners cannot read the outbox: counted with the privileged test connection.
    const events = await database.execute<{ count: number }>(
      sql`select count(*)::int as count from public.outbox_events
          where type = 'CardIssued' and payload ->> 'cardId' = ${issued[0]?.id ?? ""}`,
    );
    expect(events[0]?.count).toBe(1);
  });

  it("another business cannot see the customers or cards", async () => {
    const seen = await asOwner(other, (tx) => tx.select().from(customers));
    expect(seen).toEqual([]);
  });

  it("refuses the sign-up once the program is archived", async () => {
    const archived = await asOwner(owner, (tx) =>
      archiveProgram(ownerDeps(tx), { businessId: owner.business.id, programId: program.id }),
    );
    expect(archived.ok).toBe(true);
    const result = await enroll(`tarde-${randomUUID()}@example.com`);
    expect(result).toEqual({ ok: false, error: { code: "no_active_program" } });
  });

  it("cards in progress lock the stamp count, seen only by the program's owner", async () => {
    await enroll(`uso-${randomUUID()}@example.com`);
    const usage = (tx: Transaction) => new DrizzleProgramUsage(tx).hasCardsInProgress(program.id);
    expect(await asOwner(owner, usage)).toBe(true);
    expect(await asOwner(other, usage)).toBe(false);
  });

  it("gives the program join code to the program owner only", async () => {
    expect(await asOwner(owner, (tx) => programJoinCode(tx, program.id))).toBe(joinCode);
    expect(await asOwner(other, (tx) => programJoinCode(tx, program.id))).toBeNull();
  });
});
