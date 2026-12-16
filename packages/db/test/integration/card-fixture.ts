import { randomBytes, randomUUID } from "node:crypto";
import {
  activateProgram,
  createBranch,
  createProgram,
  enrollCustomer,
  type Branch,
  type Program,
  type WalletPlatform,
} from "@fidelly/domain";
import { eq } from "drizzle-orm";
import { withAnon, withRls, type Database, type Transaction } from "../../src/client";
import { DrizzleBranchRepository } from "../../src/repositories/branch-repository";
import { DrizzleEnrollmentRepository } from "../../src/repositories/enrollment-repository";
import {
  DrizzleProgramRepository,
  DrizzleProgramUsage,
} from "../../src/repositories/program-repository";
import { branches } from "../../src/schema";
import { ownerWithBusiness } from "./helpers";

export const clock = { now: () => new Date() };
export const ids = { uuid: () => randomUUID() };
export const tokens = { random: (bytes: number) => randomBytes(bytes).toString("base64url") };

export const branchDetails = {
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

export const programDetails = {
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

export const form = (email: string) => ({
  firstName: "Ana",
  lastName: "Pérez",
  email,
  birthDate: "1990-05-20",
  privacyAccepted: true,
  marketingConsent: true,
});

export type Owner = Awaited<ReturnType<typeof ownerWithBusiness>>;

export const asOwner = <T>(database: Database, who: Owner, work: (tx: Transaction) => Promise<T>) =>
  withRls(database, who.claims, work);

export const ownerDeps = (tx: Transaction) => ({
  branches: new DrizzleBranchRepository(tx),
  programs: new DrizzleProgramRepository(tx),
  usage: new DrizzleProgramUsage(tx),
  clock,
  ids,
});

/** A business with a branch and an active program, through the real use cases. */
export async function businessWithActiveProgram(database: Database, name: string) {
  const owner = await ownerWithBusiness(name);
  const created = await asOwner(database, owner, (tx) =>
    createBranch(ownerDeps(tx), { businessId: owner.business.id, details: branchDetails }),
  );
  if (!created.ok) throw new Error(created.error.code);
  const branch: Branch = created.value;
  const draft = await asOwner(database, owner, (tx) =>
    createProgram(ownerDeps(tx), {
      businessId: owner.business.id,
      branchId: branch.id,
      details: programDetails,
    }),
  );
  if (!draft.ok) throw new Error(draft.error.code);
  const active = await asOwner(database, owner, (tx) =>
    activateProgram(ownerDeps(tx), { businessId: owner.business.id, programId: draft.value.id }),
  );
  if (!active.ok) throw new Error(active.error.code);
  const program: Program = active.value.after;
  const [row] = await asOwner(database, owner, (tx) =>
    tx.select({ joinCode: branches.joinCode }).from(branches).where(eq(branches.id, branch.id)),
  );
  return { owner, branch, program, joinCode: row?.joinCode ?? "" };
}

/** Anonymous sign-up, as the public page does it (ADR 0007). */
export const enrollAnonymously = (
  database: Database,
  joinCode: string,
  email: string,
  platform: WalletPlatform = "google",
) =>
  withAnon(database, (tx) =>
    enrollCustomer(
      { enrollment: new DrizzleEnrollmentRepository(tx), clock, ids, tokens },
      { joinCode, form: form(email), platform },
    ),
  );
