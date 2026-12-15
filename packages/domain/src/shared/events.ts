import type { BusinessId, EventId } from "./ids";

/**
 * Domain event. Persisted in the outbox inside the same transaction as the change
 * that produced it (CLAUDE.md §4.3), then processed by a background job.
 */
export interface DomainEvent<Type extends string, Payload> {
  readonly id: EventId;
  readonly type: Type;
  readonly businessId: BusinessId;
  readonly occurredAt: Date;
  readonly payload: Payload;
}
