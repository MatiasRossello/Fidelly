import "server-only";
import type { AuditEntry, AuditLogger } from "@fidelly/domain";
import type { Transaction } from "../client";
import { auditLog } from "../schema";

const USER_AGENT_MAX_LENGTH = 512;

/**
 * AuditLogger over the caller's transaction, so the entry commits or rolls back together
 * with the change it describes. RLS only accepts entries written as the current user.
 */
export class DrizzleAuditLogger implements AuditLogger {
  constructor(private readonly tx: Transaction) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.tx.insert(auditLog).values({
      businessId: entry.businessId,
      actorUserId: entry.actorId,
      actorKind: entry.actorKind,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      before: entry.before ?? null,
      after: entry.after ?? null,
      ip: entry.ip,
      userAgent: entry.userAgent?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
    });
  }
}
