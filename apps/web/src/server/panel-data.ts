import "server-only";
import {
  customerProfile,
  DrizzleBranchRepository,
  listCustomers,
  DrizzleProgramRepository,
  listAuditLog,
  withRls,
  type AuditLogFilters,
} from "@fidelly/db";
import { branchIdSchema, customerIdSchema, programIdSchema, type Business } from "@fidelly/domain";
import type { SessionClaims } from "@/server/auth/session";
import { database } from "@/server/db";

/** Reads for the panel pages, always as the signed-in owner under RLS (CLAUDE.md §6.2). */
export interface Owner {
  readonly claims: SessionClaims;
  readonly business: Business;
}

export function loadBranches(owner: Owner) {
  return withRls(database(), owner.claims, (tx) =>
    new DrizzleBranchRepository(tx).listByBusiness(owner.business.id),
  );
}

/** The branch, or null when the id is malformed, unknown, archived or of another business. */
export async function loadBranch(owner: Owner, rawId: string) {
  const id = branchIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const branch = await withRls(database(), owner.claims, (tx) =>
    new DrizzleBranchRepository(tx).findById(id.data),
  );
  return branch?.businessId === owner.business.id ? branch : null;
}

export function loadPrograms(owner: Owner) {
  return withRls(database(), owner.claims, (tx) =>
    new DrizzleProgramRepository(tx).listByBusiness(owner.business.id),
  );
}

export async function loadProgram(owner: Owner, rawId: string) {
  const id = programIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const program = await withRls(database(), owner.claims, (tx) =>
    new DrizzleProgramRepository(tx).findById(id.data),
  );
  return program?.businessId === owner.business.id ? program : null;
}

export function loadAuditLog(owner: Owner, filters: AuditLogFilters) {
  return withRls(database(), owner.claims, (tx) => listAuditLog(tx, owner.business.id, filters));
}

const CUSTOMER_PAGE = 50;

/** The newest customers, or those matching a name or email (CLAUDE.md §7, Clientes). */
export function loadCustomers(owner: Owner, search: string) {
  return withRls(database(), owner.claims, (tx) =>
    listCustomers(tx, { search: search.slice(0, 100), limit: CUSTOMER_PAGE }),
  );
}

/** The customer page, or null when the id is malformed, unknown or of another business. */
export async function loadCustomer(owner: Owner, rawId: string) {
  const id = customerIdSchema.safeParse(rawId);
  if (!id.success) return null;
  const profile = await withRls(database(), owner.claims, (tx) => customerProfile(tx, id.data));
  return profile?.businessId === owner.business.id ? profile : null;
}
