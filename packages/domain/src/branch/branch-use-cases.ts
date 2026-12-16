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
  geocodeQuerySchema,
  type Address,
  type Branch,
  type ConfirmedLocation,
  type Coordinates,
} from "./branch";

type BranchNotFound = DomainError<"branch_not_found">;
type InvalidCoordinates = DomainError<"invalid_coordinates">;

/**
 * The pin the owner confirmed in the form: undefined when the form sent none, null for "no
 * confirmed pin", otherwise coordinates that must be inside Argentina.
 */
function parsePin(pin: unknown): Result<Coordinates | null | undefined, InvalidCoordinates> {
  if (pin === undefined || pin === null) return ok(pin);
  const parsed = coordinatesSchema.safeParse(pin);
  return parsed.success ? ok(parsed.data) : err(domainError("invalid_coordinates"));
}

function samePoint(a: Coordinates, b: Coordinates): boolean {
  return a.latitude === b.latitude && a.longitude === b.longitude;
}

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

/**
 * Creates a branch. The pin comes with it when the owner confirmed it on the form's map;
 * without one the branch shows "Ubicación sin confirmar" (CLAUDE.md §2.6).
 */
export async function createBranch(
  deps: { readonly branches: BranchRepository; readonly clock: Clock; readonly ids: IdGenerator },
  input: {
    readonly businessId: BusinessId;
    readonly details: unknown;
    readonly location?: unknown;
  },
): Promise<Result<Branch, DomainError<"invalid_branch"> | InvalidCoordinates>> {
  const details = branchDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_branch"));
  const pin = parsePin(input.location);
  if (!pin.ok) return pin;
  const now = deps.clock.now();
  const branch: Branch = {
    ...details.data,
    id: branchIdSchema.parse(deps.ids.uuid()),
    businessId: input.businessId,
    location: pin.value ? { ...pin.value, confirmedAt: now } : null,
    createdAt: now,
  };
  await deps.branches.create(branch);
  return ok(branch);
}

/**
 * Edits a branch and, when the form sends one, its confirmed pin (null: no confirmed pin). The
 * same point keeps its confirmation date. Without a pin in the request, a new address
 * invalidates the confirmed one: the owner has to confirm the location again before the
 * proximity notice works (CLAUDE.md §2.6).
 */
export async function updateBranch(
  deps: { readonly branches: BranchRepository; readonly clock: Clock },
  input: {
    readonly businessId: BusinessId;
    readonly branchId: BranchId;
    readonly details: unknown;
    readonly location?: unknown;
  },
): Promise<
  Result<Change<Branch>, DomainError<"invalid_branch"> | InvalidCoordinates | BranchNotFound>
> {
  const details = branchDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_branch"));
  const pin = parsePin(input.location);
  if (!pin.ok) return pin;
  const before = await findOwnBranch(deps.branches, input.businessId, input.branchId);
  if (!before) return err(domainError("branch_not_found"));
  const after: Branch = {
    ...before,
    ...details.data,
    location: nextLocation(before, details.data.address, pin.value, deps.clock),
  };
  await deps.branches.update(after);
  return ok({ before, after });
}

function nextLocation(
  before: Branch,
  address: Address,
  pin: Coordinates | null | undefined,
  clock: Clock,
): ConfirmedLocation | null {
  if (pin === undefined) return sameAddress(before.address, address) ? before.location : null;
  if (pin === null) return null;
  if (before.location && samePoint(before.location, pin)) return before.location;
  return { ...pin, confirmedAt: clock.now() };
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

/** Suggested pin for an address being typed; the owner moves or confirms it on the map. */
export async function suggestBranchLocation(
  deps: { readonly geocoder: Geocoder },
  input: { readonly address: unknown },
): Promise<Result<Coordinates | null, DomainError<"invalid_branch" | "geocoder_unavailable">>> {
  const query = geocodeQuerySchema.safeParse(input.address);
  if (!query.success) return err(domainError("invalid_branch"));
  return deps.geocoder.geocode(query.data);
}

/** Town of a point the owner picked on the map, to fill an empty "Ciudad". */
export async function locateBranchPin(
  deps: { readonly geocoder: Geocoder },
  input: { readonly coordinates: unknown },
): Promise<Result<string | null, InvalidCoordinates | DomainError<"geocoder_unavailable">>> {
  const coordinates = coordinatesSchema.safeParse(input.coordinates);
  if (!coordinates.success) return err(domainError("invalid_coordinates"));
  return deps.geocoder.locate(coordinates.data);
}
