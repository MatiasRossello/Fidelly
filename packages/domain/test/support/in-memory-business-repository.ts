import {
  err,
  ok,
  type Business,
  type BusinessId,
  type BusinessName,
  type BusinessRepository,
  type RegisterWithOwnerError,
  type RegisterWithOwnerInput,
  type Result,
} from "../../src";

/** Test double for BusinessRepository: keeps businesses and memberships in memory. */
export class InMemoryBusinessRepository implements BusinessRepository {
  readonly saved: RegisterWithOwnerInput[] = [];
  readonly memberships = new Map<string, Business>();
  readonly byId = new Map<string, Business>();
  readonly renames: { id: BusinessId; name: BusinessName }[] = [];
  failNextWithRace = false;

  add(business: Business): void {
    this.byId.set(business.id, business);
  }

  findById(id: BusinessId): Promise<Business | null> {
    return Promise.resolve(this.byId.get(id) ?? null);
  }

  findByMember(userId: string): Promise<Business | null> {
    return Promise.resolve(this.memberships.get(userId) ?? null);
  }

  registerWithOwner(input: RegisterWithOwnerInput): Promise<Result<void, RegisterWithOwnerError>> {
    if (this.failNextWithRace) {
      return Promise.resolve(err({ code: "already_registered" }));
    }
    this.saved.push(input);
    this.memberships.set(input.ownerId, input.business);
    this.byId.set(input.business.id, input.business);
    return Promise.resolve(ok(undefined));
  }

  rename(id: BusinessId, name: BusinessName): Promise<void> {
    this.renames.push({ id, name });
    const current = this.byId.get(id);
    if (current) this.byId.set(id, { ...current, name });
    return Promise.resolve();
  }
}
