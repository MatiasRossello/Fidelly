import type { Branch, ConfirmedLocation } from "../branch/branch";
import type { BranchId, BusinessId } from "../shared/ids";

export interface BranchRepository {
  /** Branches of the business that are not archived, oldest first. */
  listByBusiness(businessId: BusinessId): Promise<Branch[]>;
  /** Branch by id (archived ones excluded), or null if missing or not visible (RLS). */
  findById(id: BranchId): Promise<Branch | null>;
  /** Saves a new branch with its hours. */
  create(branch: Branch): Promise<void>;
  /** Saves the details (and replaces the hours) and the location of an existing branch. */
  update(branch: Branch): Promise<void>;
  /** Soft delete. */
  archive(id: BranchId, at: Date): Promise<void>;
}

export type { ConfirmedLocation };
