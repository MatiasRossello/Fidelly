import type { Branch } from "../branch/branch";
import type { Change } from "../business/update-business-settings";
import type { AssetStorage } from "../ports/asset-storage";
import type { BranchRepository } from "../ports/branch-repository";
import type { Clock, IdGenerator } from "../ports/infrastructure";
import type { ProgramRepository, ProgramUsage } from "../ports/program-repository";
import { domainError, type DomainError } from "../shared/errors";
import {
  eventIdSchema,
  programIdSchema,
  type BranchId,
  type BusinessId,
  type ProgramId,
} from "../shared/ids";
import { inspectPng, type ImageError } from "../shared/image";
import { err, ok, type Result } from "../shared/result";
import {
  passFieldsOf,
  programDetailsSchema,
  type Program,
  type ProgramDesignChanged,
  type ProgramDetails,
  type ProgramImageKind,
} from "./program";

type ProgramNotFound = DomainError<"program_not_found">;
type BranchNotFound = DomainError<"branch_not_found">;
type InvalidProgram = DomainError<"invalid_program">;
/** The proximity notice needs a pin confirmed on the map (CLAUDE.md §2.6). */
type LocationNotConfirmed = DomainError<"location_not_confirmed">;
type InvalidTransition = DomainError<"invalid_transition">;
type ActiveConflict = DomainError<"branch_has_active_program">;

interface ProgramDeps {
  readonly programs: ProgramRepository;
  readonly branches: BranchRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

async function findOwnProgram(
  programs: ProgramRepository,
  businessId: BusinessId,
  programId: ProgramId,
): Promise<Program | null> {
  const program = await programs.findById(programId);
  return program?.businessId === businessId ? program : null;
}

async function findOwnBranch(
  branches: BranchRepository,
  businessId: BusinessId,
  branchId: BranchId,
): Promise<Branch | null> {
  const branch = await branches.findById(branchId);
  return branch?.businessId === businessId ? branch : null;
}

function proximityAllowed(details: ProgramDetails, branch: Branch): boolean {
  return !details.proximity.enabled || branch.location !== null;
}

/** Event for active programs whose pass content changed; null otherwise. */
function designChangeEvent(
  deps: Pick<ProgramDeps, "clock" | "ids">,
  before: Program,
  after: Program,
): ProgramDesignChanged | null {
  if (after.status !== "active") return null;
  if (JSON.stringify(passFieldsOf(before)) === JSON.stringify(passFieldsOf(after))) return null;
  return {
    id: eventIdSchema.parse(deps.ids.uuid()),
    type: "ProgramDesignChanged",
    businessId: after.businessId,
    occurredAt: deps.clock.now(),
    payload: { programId: after.id },
  };
}

/** New programs start as drafts. */
export async function createProgram(
  deps: ProgramDeps,
  input: {
    readonly businessId: BusinessId;
    readonly branchId: BranchId;
    readonly details: unknown;
  },
): Promise<Result<Program, InvalidProgram | BranchNotFound | LocationNotConfirmed>> {
  const details = programDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_program"));
  const branch = await findOwnBranch(deps.branches, input.businessId, input.branchId);
  if (!branch) return err(domainError("branch_not_found"));
  if (!proximityAllowed(details.data, branch)) return err(domainError("location_not_confirmed"));
  const program: Program = {
    ...details.data,
    id: programIdSchema.parse(deps.ids.uuid()),
    businessId: input.businessId,
    branchId: branch.id,
    status: "draft",
    images: { logoPath: null, coverPath: null },
    createdAt: deps.clock.now(),
    activatedAt: null,
    archivedAt: null,
  };
  await deps.programs.create(program);
  return ok(program);
}

/**
 * Edits a draft or active program. The number of stamps is locked while cards are in progress
 * (CLAUDE.md §2.2); pass-visible changes on an active program emit `ProgramDesignChanged`.
 */
export async function updateProgram(
  deps: ProgramDeps & { readonly usage: ProgramUsage },
  input: {
    readonly businessId: BusinessId;
    readonly programId: ProgramId;
    readonly details: unknown;
  },
): Promise<
  Result<
    Change<Program>,
    | InvalidProgram
    | ProgramNotFound
    | BranchNotFound
    | LocationNotConfirmed
    | DomainError<"program_archived" | "stamps_locked">
  >
> {
  const details = programDetailsSchema.safeParse(input.details);
  if (!details.success) return err(domainError("invalid_program"));
  const before = await findOwnProgram(deps.programs, input.businessId, input.programId);
  if (!before) return err(domainError("program_not_found"));
  if (before.status === "archived") return err(domainError("program_archived"));
  if (
    details.data.stampsRequired !== before.stampsRequired &&
    (await deps.usage.hasCardsInProgress(before.id))
  ) {
    return err(domainError("stamps_locked"));
  }
  const branch = await findOwnBranch(deps.branches, input.businessId, before.branchId);
  if (!branch) return err(domainError("branch_not_found"));
  if (!proximityAllowed(details.data, branch)) return err(domainError("location_not_confirmed"));

  const after: Program = { ...before, ...details.data };
  const saved = await deps.programs.update(after, designChangeEvent(deps, before, after));
  if (!saved.ok) throw new Error("update of a program without status change reported a conflict");
  return ok({ before, after });
}

/** Replaces (or removes, with `data: null`) the program logo or cover image. */
export async function changeProgramImage(
  deps: ProgramDeps & { readonly assets: AssetStorage },
  input: {
    readonly businessId: BusinessId;
    readonly programId: ProgramId;
    readonly kind: ProgramImageKind;
    readonly data: Uint8Array | null;
  },
): Promise<
  Result<
    Change<Program>,
    ImageError | ProgramNotFound | DomainError<"program_archived" | "upload_failed">
  >
> {
  const before = await findOwnProgram(deps.programs, input.businessId, input.programId);
  if (!before) return err(domainError("program_not_found"));
  if (before.status === "archived") return err(domainError("program_archived"));

  let path: string | null = null;
  if (input.data) {
    const png = inspectPng(input.data);
    if (!png.ok) return png;
    path = `${before.businessId}/programs/${before.id}/${input.kind}-${deps.ids.uuid()}.png`;
    const uploaded = await deps.assets.upload(path, input.data);
    if (!uploaded.ok) return uploaded;
  }
  const images =
    input.kind === "logo"
      ? { ...before.images, logoPath: path }
      : { ...before.images, coverPath: path };
  const after: Program = { ...before, images };
  const saved = await deps.programs.update(after, designChangeEvent(deps, before, after));
  if (!saved.ok) throw new Error("image change reported a conflict");
  return ok({ before, after });
}

/**
 * Draft → active. At most one active program per branch (CLAUDE.md §2.2). The branch may have
 * lost its pin since the draft was saved (address changed): proximity needs it again (§2.6).
 */
export async function activateProgram(
  deps: ProgramDeps,
  input: { readonly businessId: BusinessId; readonly programId: ProgramId },
): Promise<
  Result<
    Change<Program>,
    ProgramNotFound | BranchNotFound | InvalidTransition | ActiveConflict | LocationNotConfirmed
  >
> {
  const before = await findOwnProgram(deps.programs, input.businessId, input.programId);
  if (!before) return err(domainError("program_not_found"));
  if (before.status !== "draft") return err(domainError("invalid_transition"));
  const branch = await findOwnBranch(deps.branches, input.businessId, before.branchId);
  if (!branch) return err(domainError("branch_not_found"));
  if (!proximityAllowed(before, branch)) return err(domainError("location_not_confirmed"));
  if (await deps.programs.findActiveByBranch(branch.id)) {
    return err(domainError("branch_has_active_program"));
  }
  const after: Program = { ...before, status: "active", activatedAt: deps.clock.now() };
  const saved = await deps.programs.update(after, null);
  if (!saved.ok) return saved;
  return ok({ before, after });
}

/**
 * Draft or active → archived (final). Cards in progress stay linked to the program until they
 * complete [SUPUESTO, CLAUDE.md §2.2].
 */
export async function archiveProgram(
  deps: ProgramDeps,
  input: { readonly businessId: BusinessId; readonly programId: ProgramId },
): Promise<Result<Change<Program>, ProgramNotFound | InvalidTransition>> {
  const before = await findOwnProgram(deps.programs, input.businessId, input.programId);
  if (!before) return err(domainError("program_not_found"));
  if (before.status === "archived") return err(domainError("invalid_transition"));
  const after: Program = { ...before, status: "archived", archivedAt: deps.clock.now() };
  const saved = await deps.programs.update(after, null);
  if (!saved.ok) throw new Error("archiving reported a conflict");
  return ok({ before, after });
}

/**
 * Copies a program as a new draft in the same branch. The name comes from the caller (the UI
 * translates "copy"). The proximity notice is turned off if the branch lost its pin.
 */
export async function duplicateProgram(
  deps: ProgramDeps,
  input: { readonly businessId: BusinessId; readonly programId: ProgramId; readonly name: string },
): Promise<Result<Program, ProgramNotFound | BranchNotFound | InvalidProgram>> {
  const source = await findOwnProgram(deps.programs, input.businessId, input.programId);
  if (!source) return err(domainError("program_not_found"));
  const branch = await findOwnBranch(deps.branches, input.businessId, source.branchId);
  if (!branch) return err(domainError("branch_not_found"));
  const details = programDetailsSchema.safeParse({ ...source, name: input.name });
  if (!details.success) return err(domainError("invalid_program"));
  const proximity = proximityAllowed(details.data, branch)
    ? details.data.proximity
    : { ...details.data.proximity, enabled: false };
  const copy: Program = {
    ...details.data,
    proximity,
    id: programIdSchema.parse(deps.ids.uuid()),
    businessId: source.businessId,
    branchId: source.branchId,
    status: "draft",
    images: source.images,
    createdAt: deps.clock.now(),
    activatedAt: null,
    archivedAt: null,
  };
  await deps.programs.create(copy);
  return ok(copy);
}
