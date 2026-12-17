import {
  type BirthdayBenefitSettings,
  err,
  ok,
  type Business,
  type BusinessId,
  type BusinessRepository,
  type BusinessSettings,
  type RegisterWithOwnerError,
  type RegisterWithOwnerInput,
  type Result,
} from "../../src";

/** Test double for BusinessRepository: keeps businesses and memberships in memory. */
export class InMemoryBusinessRepository implements BusinessRepository {
  readonly saved: RegisterWithOwnerInput[] = [];
  readonly memberships = new Map<string, Business>();
  readonly byId = new Map<string, Business>();
  readonly writes: string[] = [];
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

  updateBirthdayBenefit(id: BusinessId, birthday: BirthdayBenefitSettings): Promise<void> {
    this.writes.push(`birthday:${id}`);
    const current = this.byId.get(id);
    if (current) this.byId.set(id, { ...current, birthday });
    return Promise.resolve();
  }

  updateSettings(id: BusinessId, settings: BusinessSettings): Promise<void> {
    this.writes.push(`settings:${id}`);
    const current = this.byId.get(id);
    if (current) this.byId.set(id, { ...current, ...settings });
    return Promise.resolve();
  }

  setLogo(id: BusinessId, logoPath: string | null): Promise<void> {
    this.writes.push(`logo:${id}:${logoPath ?? "none"}`);
    const current = this.byId.get(id);
    if (current) this.byId.set(id, { ...current, logoPath });
    return Promise.resolve();
  }
}
