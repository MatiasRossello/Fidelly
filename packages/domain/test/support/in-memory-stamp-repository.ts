import type {
  BusinessId,
  CardId,
  PublicToken,
  RecordedOperation,
  StampChange,
  StampRepository,
  StampTarget,
} from "../../src";

/** Test double for StampRepository: cards in memory, saves appended in order. */
export class InMemoryStampRepository implements StampRepository {
  readonly targets = new Map<CardId, StampTarget>();
  readonly saved: StampChange[] = [];

  add(target: StampTarget): void {
    this.targets.set(target.card.id, target);
  }

  current(cardId: CardId): StampTarget {
    const target = this.targets.get(cardId);
    if (target === undefined) throw new Error("unknown card");
    return target;
  }

  lockByToken(businessId: BusinessId, token: PublicToken): Promise<StampTarget | null> {
    const found = [...this.targets.values()].find(
      (target) => target.card.businessId === businessId && target.card.publicToken === token,
    );
    return Promise.resolve(found ?? null);
  }

  lockById(businessId: BusinessId, cardId: CardId): Promise<StampTarget | null> {
    const found = this.targets.get(cardId);
    return Promise.resolve(found?.card.businessId === businessId ? found : null);
  }

  findOperation(businessId: BusinessId, idempotencyKey: string): Promise<RecordedOperation | null> {
    const found = this.saved.find(
      (change) =>
        change.stampEvent.businessId === businessId &&
        change.stampEvent.idempotencyKey === idempotencyKey,
    );
    return Promise.resolve(
      found === undefined ? null : { kind: found.stampEvent.kind, cardId: found.card.id },
    );
  }

  save(change: StampChange): Promise<void> {
    this.saved.push(change);
    const before = this.current(change.card.id);
    const lastStampAt =
      change.stampEvent.kind === "scan" ? change.stampEvent.createdAt : before.lastStampAt;
    this.targets.set(change.card.id, { ...before, card: change.card, lastStampAt });
    return Promise.resolve();
  }
}
