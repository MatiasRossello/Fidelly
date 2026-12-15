import type { Program, ProgramDesignChanged } from "../program/program";
import type { DomainError } from "../shared/errors";
import type { BranchId, BusinessId, ProgramId } from "../shared/ids";
import type { Result } from "../shared/result";

export type SaveProgramError = DomainError<"branch_has_active_program">;

export interface ProgramRepository {
  /** Programs of the business, newest first. */
  listByBusiness(businessId: BusinessId): Promise<Program[]>;
  findById(id: ProgramId): Promise<Program | null>;
  findActiveByBranch(branchId: BranchId): Promise<Program | null>;
  create(program: Program): Promise<void>;
  /**
   * Saves the program and, when given, its outbox event in the same transaction. A concurrent
   * activation in the same branch is reported as `branch_has_active_program` (unique index).
   */
  update(
    program: Program,
    event: ProgramDesignChanged | null,
  ): Promise<Result<void, SaveProgramError>>;
}

/** Card usage of a program. Cards arrive in Fase 2; the rule is enforced from now on. */
export interface ProgramUsage {
  hasCardsInProgress(programId: ProgramId): Promise<boolean>;
}
