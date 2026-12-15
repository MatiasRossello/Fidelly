import {
  domainError,
  err,
  ok,
  type AssetStorage,
  type Branch,
  type BranchId,
  type BranchRepository,
  type BusinessId,
  type Clock,
  type DomainError,
  type IdGenerator,
  type Program,
  type ProgramDesignChanged,
  type ProgramId,
  type ProgramRepository,
  type ProgramUsage,
  type Result,
  type SaveProgramError,
} from "../../src";

export class InMemoryBranchRepository implements BranchRepository {
  readonly byId = new Map<string, Branch>();
  readonly archived = new Set<string>();

  add(branch: Branch): void {
    this.byId.set(branch.id, branch);
  }

  listByBusiness(businessId: BusinessId): Promise<Branch[]> {
    return Promise.resolve(
      [...this.byId.values()].filter(
        (b) => b.businessId === businessId && !this.archived.has(b.id),
      ),
    );
  }

  findById(id: BranchId): Promise<Branch | null> {
    return Promise.resolve(this.archived.has(id) ? null : (this.byId.get(id) ?? null));
  }

  create(branch: Branch): Promise<void> {
    this.byId.set(branch.id, branch);
    return Promise.resolve();
  }

  update(branch: Branch): Promise<void> {
    this.byId.set(branch.id, branch);
    return Promise.resolve();
  }

  archive(id: BranchId): Promise<void> {
    this.archived.add(id);
    return Promise.resolve();
  }
}

/** Mirrors the database's partial unique index: one active program per branch. */
export class InMemoryProgramRepository implements ProgramRepository {
  readonly byId = new Map<string, Program>();
  readonly events: ProgramDesignChanged[] = [];

  add(program: Program): void {
    this.byId.set(program.id, program);
  }

  listByBusiness(businessId: BusinessId): Promise<Program[]> {
    return Promise.resolve([...this.byId.values()].filter((p) => p.businessId === businessId));
  }

  findById(id: ProgramId): Promise<Program | null> {
    return Promise.resolve(this.byId.get(id) ?? null);
  }

  findActiveByBranch(branchId: BranchId): Promise<Program | null> {
    return Promise.resolve(
      [...this.byId.values()].find((p) => p.branchId === branchId && p.status === "active") ?? null,
    );
  }

  create(program: Program): Promise<void> {
    this.byId.set(program.id, program);
    return Promise.resolve();
  }

  update(
    program: Program,
    event: ProgramDesignChanged | null,
  ): Promise<Result<void, SaveProgramError>> {
    const conflict = [...this.byId.values()].some(
      (p) =>
        p.id !== program.id &&
        p.branchId === program.branchId &&
        p.status === "active" &&
        program.status === "active",
    );
    if (conflict) return Promise.resolve(err(domainError("branch_has_active_program")));
    this.byId.set(program.id, program);
    if (event) this.events.push(event);
    return Promise.resolve(ok(undefined));
  }
}

export class FixedProgramUsage implements ProgramUsage {
  constructor(private readonly inProgress: boolean) {}
  hasCardsInProgress(): Promise<boolean> {
    return Promise.resolve(this.inProgress);
  }
}

export class InMemoryAssetStorage implements AssetStorage {
  readonly files = new Map<string, Uint8Array>();
  failUploads = false;

  upload(path: string, data: Uint8Array): Promise<Result<void, DomainError<"upload_failed">>> {
    if (this.failUploads) return Promise.resolve(err(domainError("upload_failed")));
    this.files.set(path, data);
    return Promise.resolve(ok(undefined));
  }
}

export const fixedClock = (iso = "2026-12-15T13:00:00.000Z"): Clock => ({
  now: () => new Date(iso),
});

/** Deterministic v4-shaped UUIDs. */
export function sequentialIds(): IdGenerator {
  let next = 0;
  return {
    uuid: () => `00000000-0000-4000-8000-${(++next).toString(16).padStart(12, "0")}`,
  };
}
