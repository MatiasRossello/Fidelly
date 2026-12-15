import { randomBytes, randomUUID } from "node:crypto";
import {
  activateProgram,
  archiveProgram,
  createBranch,
  createProgram,
  enrollCustomer,
  findSignupBranch,
  type Branch,
  type Program,
} from "@fidelly/domain";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withAnon, withRls, type Transaction } from "../../src/client";
import { DrizzleBranchRepository } from "../../src/repositories/branch-repository";
import { DrizzleEnrollmentRepository } from "../../src/repositories/enrollment-repository";
import {
  DrizzleProgramRepository,
  DrizzleProgramUsage,
} from "../../src/repositories/program-repository";
import { branches, cards, customers } from "../../src/schema";
import { ownerWithBusiness } from "./helpers";

const clock = { now: () => new Date() };
const ids = { uuid: () => randomUUID() };
const tokens = { random: (bytes: number) => randomBytes(bytes).toString("base64url") };

const branchDetails = {
  name: "Sucursal Alta",
  address: {
    street: "Av. Santa Fe",
    number: "3200",
    city: "Ciudad Autónoma de Buenos Aires",
    province: "caba",
    postalCode: "C1425BGN",
  },
  timezone: "America/Argentina/Buenos_Aires",
  phone: "",
  hours: [[], [], [], [], [], [], []],
};

const programDetails = {
  name: "Diez cafés",
  stampsRequired: 10,
  rewardDescription: "Un café gratis",
  design: {
    backgroundColor: "#603BC2",
    foregroundColor: "#FFFFFF",
    labelColor: "#FFE08A",
    stampIcon: "coffee",
  },
  proximity: { enabled: false, text: "" },
  birthday: { enabled: false, text: "", validDays: 7 },
  minMinutesBetweenStamps: 10,
  terms: "",
};

const form = (email: string) => ({
  firstName: "Ana",
  lastName: "Pérez",
  email,
  birthDate: "1990-05-20",
  privacyAccepted: true,
  marketingConsent: true,
});

describe("anonymous sign-up against the real database (ADR 0007)", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let other: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let branch: Branch;
  let program: Program;
  let joinCode: string;

  const asOwner = <T>(who: typeof owner, work: (tx: Transaction) => Promise<T>) =>
    withRls(database, who.claims, work);
  const ownerDeps = (tx: Transaction) => ({
    branches: new DrizzleBranchRepository(tx),
    programs: new DrizzleProgramRepository(tx),
    usage: new DrizzleProgramUsage(),
    clock,
    ids,
  });
  const enroll = (email: string) =>
    withAnon(database, (tx) =>
      enrollCustomer(
        { enrollment: new DrizzleEnrollmentRepository(tx), clock, ids, tokens },
        { joinCode, form: form(email), platform: "google" },
      ),
    );

  beforeAll(async () => {
    owner = await ownerWithBusiness("Café Alta");
    other = await ownerWithBusiness("Café Ajeno");
    const created = await asOwner(owner, (tx) =>
      createBranch(ownerDeps(tx), { businessId: owner.business.id, details: branchDetails }),
    );
    if (!created.ok) throw new Error(created.error.code);
    branch = created.value;
    const draft = await asOwner(owner, (tx) =>
      createProgram(ownerDeps(tx), {
        businessId: owner.business.id,
        branchId: branch.id,
        details: programDetails,
      }),
    );
    if (!draft.ok) throw new Error(draft.error.code);
    const active = await asOwner(owner, (tx) =>
      activateProgram(ownerDeps(tx), { businessId: owner.business.id, programId: draft.value.id }),
    );
    if (!active.ok) throw new Error(active.error.code);
    program = active.value.after;
    const [row] = await asOwner(owner, (tx) =>
      tx.select({ joinCode: branches.joinCode }).from(branches).where(eq(branches.id, branch.id)),
    );
    joinCode = row?.joinCode ?? "";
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
});
