import type { BusinessCategory, BusinessStatus } from "../business/business";
import type { BusinessId } from "../shared/ids";

/** Platform-wide counts; never personal data (CLAUDE.md §6.9). */
export interface PlatformMetrics {
  readonly businessesActive: number;
  readonly businessesSuspended: number;
  readonly branches: number;
  readonly cardsApple: number;
  readonly cardsGoogle: number;
  readonly stamps30d: number;
  readonly redemptions30d: number;
  readonly openFailures: number;
}

export interface AdminBusinessRow {
  readonly id: BusinessId;
  readonly name: string;
  readonly category: BusinessCategory | null;
  readonly status: BusinessStatus;
  readonly createdAt: Date;
  readonly branches: number;
  readonly cards: number;
}

export interface AdminBranchRow {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly province: string;
  readonly createdAt: Date;
  readonly hasActiveProgram: boolean;
  readonly cards: number;
}

export interface AdminBusinessDetail {
  readonly id: BusinessId;
  readonly name: string;
  readonly category: BusinessCategory | null;
  readonly status: BusinessStatus;
  readonly createdAt: Date;
  readonly branches: readonly AdminBranchRow[];
}

export interface JobFailure {
  readonly id: number;
  readonly businessId: BusinessId | null;
  readonly businessName: string | null;
  readonly job: string;
  readonly payload: Readonly<Record<string, unknown>> | null;
  readonly error: string;
  readonly attempts: number;
  readonly failedAt: Date;
  readonly resolvedAt: Date | null;
}

export interface AuditLogRow {
  readonly id: number;
  readonly businessId: BusinessId | null;
  readonly businessName: string | null;
  readonly actorKind: "owner" | "platform_admin";
  readonly action: string;
  readonly entity: string;
  readonly entityId: string | null;
  readonly createdAt: Date;
}

export interface Page<T> {
  readonly rows: readonly T[];
  readonly total: number;
}

/** Superadmin reads and writes. Every method fails for anyone but a superadmin with 2FA. */
export interface PlatformAdminRepository {
  metrics(): Promise<PlatformMetrics>;
  listBusinesses(filter: {
    readonly search: string | null;
    readonly status: BusinessStatus | null;
    readonly limit: number;
    readonly offset: number;
  }): Promise<Page<AdminBusinessRow>>;
  findBusiness(id: BusinessId): Promise<AdminBusinessDetail | null>;
  /** Sets the status and returns the previous one; null when the business does not exist. */
  setBusinessStatus(id: BusinessId, status: BusinessStatus): Promise<BusinessStatus | null>;
  listJobFailures(filter: {
    readonly resolved: boolean;
    readonly limit: number;
  }): Promise<readonly JobFailure[]>;
  findJobFailure(id: number): Promise<JobFailure | null>;
  /** Marks it resolved; false when it was already resolved or does not exist. */
  resolveJobFailure(id: number): Promise<boolean>;
  /** Newest first; `beforeId` pages backwards. */
  listAuditLog(filter: {
    readonly businessId: BusinessId | null;
    readonly action: string | null;
    readonly beforeId: number | null;
    readonly limit: number;
  }): Promise<readonly AuditLogRow[]>;
}
