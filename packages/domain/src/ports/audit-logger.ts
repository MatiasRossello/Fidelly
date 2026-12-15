import type { BusinessId, UserId } from "../shared/ids";

export type AuditActorKind = "owner" | "platform_admin";

/** A change made by the owner or the superadmin (CLAUDE.md §2.8). Append-only. */
export interface AuditEntry {
  readonly businessId: BusinessId | null;
  readonly actorId: UserId;
  readonly actorKind: AuditActorKind;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string | null;
  readonly before: unknown;
  readonly after: unknown;
  readonly ip: string | null;
  readonly userAgent: string | null;
}

export interface AuditLogger {
  record(entry: AuditEntry): Promise<void>;
}
