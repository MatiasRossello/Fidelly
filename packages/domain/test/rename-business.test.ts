import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { businessIdSchema, businessNameSchema, renameBusiness, type Business } from "../src";
import { InMemoryBusinessRepository } from "./support/in-memory-business-repository";

const business: Business = {
  id: businessIdSchema.parse(randomUUID()),
  name: businessNameSchema.parse("Café La Esquina"),
  defaultLocale: "es",
  status: "active",
  createdAt: new Date("2026-12-01T12:00:00.000Z"),
};

describe("renameBusiness", () => {
  let businesses: InMemoryBusinessRepository;

  beforeEach(() => {
    businesses = new InMemoryBusinessRepository();
    businesses.add(business);
  });

  it("renames and returns before/after for the audit log", async () => {
    const result = await renameBusiness(
      { businesses },
      { businessId: business.id, name: "  Café Norte " },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.before.name).toBe("Café La Esquina");
    expect(result.value.after.name).toBe("Café Norte");
    expect(businesses.renames).toEqual([{ id: business.id, name: "Café Norte" }]);
  });

  it("rejects an invalid name without touching the repository", async () => {
    const result = await renameBusiness({ businesses }, { businessId: business.id, name: "x" });
    expect(result).toEqual({ ok: false, error: { code: "invalid_business_name" } });
    expect(businesses.renames).toEqual([]);
  });

  it("returns business_not_found when the business is not visible", async () => {
    const result = await renameBusiness(
      { businesses },
      { businessId: businessIdSchema.parse(randomUUID()), name: "Café Norte" },
    );
    expect(result).toEqual({ ok: false, error: { code: "business_not_found" } });
  });

  it("does not write when the name does not change", async () => {
    const result = await renameBusiness(
      { businesses },
      { businessId: business.id, name: "Café La Esquina" },
    );
    expect(result.ok).toBe(true);
    expect(businesses.renames).toEqual([]);
  });
});
