import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  businessIdSchema,
  businessNameSchema,
  err,
  ok,
  registerBusiness,
  userIdSchema,
  type Business,
  type BusinessRepository,
  type RegisterWithOwnerInput,
  type RegisterWithOwnerError,
  type Result,
} from "../src";

class InMemoryBusinessRepository implements BusinessRepository {
  readonly saved: RegisterWithOwnerInput[] = [];
  readonly memberships = new Map<string, Business>();
  failNextWithRace = false;

  findByMember(userId: string): Promise<Business | null> {
    return Promise.resolve(this.memberships.get(userId) ?? null);
  }

  registerWithOwner(input: RegisterWithOwnerInput): Promise<Result<void, RegisterWithOwnerError>> {
    if (this.failNextWithRace) {
      return Promise.resolve(err({ code: "already_registered" }));
    }
    this.saved.push(input);
    this.memberships.set(input.ownerId, input.business);
    return Promise.resolve(ok(undefined));
  }
}

const fixedNow = new Date("2026-12-14T15:00:00.000Z");
const clock = { now: () => fixedNow };
const ids = { uuid: () => randomUUID() };
const ownerId = userIdSchema.parse(randomUUID());

describe("registerBusiness", () => {
  let businesses: InMemoryBusinessRepository;

  beforeEach(() => {
    businesses = new InMemoryBusinessRepository();
  });

  const run = (overrides: Partial<Parameters<typeof registerBusiness>[1]> = {}) =>
    registerBusiness(
      { businesses, clock, ids },
      {
        userId: ownerId,
        emailVerified: true,
        businessName: "Café La Esquina",
        locale: "es",
        ...overrides,
      },
    );

  it("creates the business, the owner membership and the BusinessRegistered event", async () => {
    const result = await run();

    expect(result.ok).toBe(true);
    expect(businesses.saved).toHaveLength(1);
    const saved = businesses.saved[0];
    if (!saved) throw new Error("expected a saved registration");
    expect(saved.ownerId).toBe(ownerId);
    expect(saved.business).toMatchObject({
      name: "Café La Esquina",
      defaultLocale: "es",
      status: "active",
      createdAt: fixedNow,
    });
    expect(saved.event).toMatchObject({
      type: "BusinessRegistered",
      businessId: saved.business.id,
      occurredAt: fixedNow,
      payload: { ownerId, name: "Café La Esquina", defaultLocale: "es" },
    });
    expect(saved.event.id).not.toBe(saved.business.id);
  });

  it("trims the business name", async () => {
    const result = await run({ businessName: "   Panadería Sol  " });

    expect(result.ok && result.value.name).toBe("Panadería Sol");
  });

  it("rejects an owner whose email is not verified", async () => {
    const result = await run({ emailVerified: false });

    expect(result).toEqual({ ok: false, error: { code: "email_not_verified" } });
    expect(businesses.saved).toHaveLength(0);
  });

  it.each(["", "   ", "A", "x".repeat(81)])("rejects the invalid name %j", async (businessName) => {
    const result = await run({ businessName });

    expect(result).toEqual({ ok: false, error: { code: "invalid_business_name" } });
    expect(businesses.saved).toHaveLength(0);
  });

  it("rejects an owner who already has a business", async () => {
    businesses.memberships.set(ownerId, {
      id: businessIdSchema.parse(randomUUID()),
      name: businessNameSchema.parse("Existente"),
      defaultLocale: "es",
      status: "active",
      createdAt: fixedNow,
    });

    const result = await run();

    expect(result).toEqual({ ok: false, error: { code: "already_registered" } });
    expect(businesses.saved).toHaveLength(0);
  });

  it("returns already_registered when a concurrent request wins the race", async () => {
    businesses.failNextWithRace = true;

    const result = await run();

    expect(result).toEqual({ ok: false, error: { code: "already_registered" } });
  });
});
