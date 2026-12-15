import type { BranchRepository } from "../ports/branch-repository";
import type { Geocoder } from "../ports/geocoder";
import type { Clock, IdGenerator } from "../ports/infrastructure";
import type { ProgramRepository } from "../ports/program-repository";
import type { Program } from "../program/program";
import type { Change } from "../business/update-business-settings";
import { domainError, type DomainError } from "../shared/errors";
import { branchIdSchema, type BranchId, type BusinessId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import {
  addressSchema,
  branchDetailsSchema,
  coordinatesSchema,
  type Address,
  type Branch,
  type Coordinates,
} from "./branch";

type BranchNotFound = DomainError<"branch_not_found">;

function sameAddress(a: Address, b: Address): boolean {
  return JSON.stringify(addressSchema.parse(a)) === JSON.stringify(addressSchema.parse(b));
}

async function findOwnBranch(
  branches: BranchRepository,
  businessId: BusinessId,
  branchId: BranchId,
): Promise<Branch | null> {
  const branch = await branches.findById(branchId);
  return branch?.businessId === businessId ? branch : null;
}

export async function createBranch(
  deps: { readonly branches: BranchRepository; readonly clock: Clock; readonly ids: IdGenerator },
  input: { readonly businessId: BusinessId; readonly details: unknown },
): Promise<Result<Branch, DomainError<"invalid_branch">>> {
  const details = branchDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_branch"));
  const branch: Branch = {
    ...details.data,
    id: branchIdSchema.parse(deps.ids.uuid()),
    businessId: input.businessId,
    location: null,
    createdAt: deps.clock.now(),
  };
  await deps.branches.create(branch);
  return ok(branch);
}

/**
 * Edits a branch. A new address invalidates the confirmed pin: the owner has to confirm the
 * location again before the proximity notice works (CLAUDE.md §2.6).
 */
export async function updateBranch(
  deps: { readonly branches: BranchRepository },
  input: {
    readonly businessId: BusinessId;
    readonly branchId: BranchId;
    readonly details: unknown;
  },
): Promise<Result<Change<Branch>, DomainError<"invalid_branch"> | BranchNotFound>> {
  const details = branchDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_branch"));
  const before = await findOwnBranch(deps.branches, input.businessId, input.branchId);
  if (!before) return err(domainError("branch_not_found"));
  const location = sameAddress(before.address, details.data.address) ? before.location : null;
  const after: Branch = { ...before, ...details.data, location };
  await deps.branches.update(after);
  return ok({ before, after });
}

export async function confirmBranchLocation(
  deps: { readonly branches: BranchRepository; readonly clock: Clock },
  input: {
    readonly businessId: BusinessId;
    readonly branchId: BranchId;
    readonly coordinates: unknown;
  },
): Promise<Result<Change<Branch>, DomainError<"invalid_coordinates"> | BranchNotFound>> {
  const coordinates = coordinatesSchema.safeParse(input.coordinates);
  if (!coordinates.success) return err(domainError("invalid_coordinates"));
  const before = await findOwnBranch(deps.branches, input.businessId, input.branchId);
  if (!before) return err(domainError("branch_not_found"));
  const after: Branch = {
    ...before,
    location: { ...coordinates.data, confirmedAt: deps.clock.now() },
  };
  await deps.branches.update(after);
  return ok({ before, after });
}

/** Soft-deletes a branch. A branch with an active program must archive that program first. */
export async function archiveBranch(
  deps: {
    readonly branches: BranchRepository;
    readonly programs: ProgramRepository;
    readonly clock: Clock;
  },
  input: { readonly businessId: BusinessId; readonly branchId: BranchId },
): Promise<
  Result<
    { readonly branch: Branch; readonly archivedDrafts: readonly Change<Program>[] },
    BranchNotFound | DomainError<"branch_has_active_program">
  >
> {
  const branch = await findOwnBranch(deps.branches, input.businessId, input.branchId);
  if (!branch) return err(domainError("branch_not_found"));
  if (await deps.programs.findActiveByBranch(branch.id)) {
    return err(domainError("branch_has_active_program"));
  }
  const now = deps.clock.now();
  // Drafts of an archived branch could never be activated: they are archived with it.
  const drafts = (await deps.programs.listByBusiness(input.businessId)).filter(
    (program) => program.branchId === branch.id && program.status === "draft",
  );
  const archivedDrafts: Change<Program>[] = [];
  for (const before of drafts) {
    const after: Program = { ...before, status: "archived", archivedAt: now };
    const saved = await deps.programs.update(after, null);
    if (!saved.ok) throw new Error("archiving a draft reported a conflict");
    archivedDrafts.push({ before, after });
  }
  await deps.branches.archive(branch.id, now);
  return ok({ branch, archivedDrafts });
}

/** Suggested pin for an address; the owner confirms or moves it on the map. */
export async function suggestBranchLocation(
  deps: { readonly geocoder: Geocoder },
  input: { readonly address: unknown },
): Promise<Result<Coordinates | null, DomainError<"invalid_branch" | "geocoder_unavailable">>> {
  const address = addressSchema.safeParse(input.address);
  if (!address.success) return err(domainError("invalid_branch"));
  return deps.geocoder.geocode(address.data);
}
