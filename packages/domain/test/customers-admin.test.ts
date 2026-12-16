import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  cardIdSchema,
  createTag,
  csvCell,
  customerIdSchema,
  deleteTag,
  eraseCustomer,
  periodRange,
  publicTokenSchema,
  returnRate,
  setCustomerTag,
  tagIdSchema,
  toCsv,
  insightPeriodSchema,
  type BusinessId,
  type Card,
  type CustomerErasureRepository,
  type CustomerId,
  type ErasureTarget,
  type Tag,
  type TagId,
  type TagRepository,
} from "../src";
import { aBranch, aBusiness, aProgram } from "./support/fixtures";

const business = aBusiness();
const other = aBusiness();
const branch = aBranch(business.id);
const program = aProgram(branch);
const ids = { uuid: () => randomUUID() };
const clock = { now: () => new Date("2026-12-17T12:00:00.000Z") };

class InMemoryTags implements TagRepository {
  readonly tags: Tag[] = [];
  readonly links = new Set<string>();
  readonly customers = new Map<CustomerId, BusinessId>();

  list(businessId: BusinessId) {
    return Promise.resolve(this.tags.filter((tag) => tag.businessId === businessId));
  }
  find(businessId: BusinessId, tagId: TagId) {
    return Promise.resolve(
      this.tags.find((tag) => tag.id === tagId && tag.businessId === businessId) ?? null,
    );
  }
  insert(tag: Tag) {
    this.tags.push(tag);
    return Promise.resolve();
  }
  delete(tag: Tag) {
    this.tags.splice(this.tags.indexOf(tag), 1);
    for (const link of [...this.links]) if (link.endsWith(tag.id)) this.links.delete(link);
    return Promise.resolve();
  }
  customerExists(businessId: BusinessId, customerId: CustomerId) {
    return Promise.resolve(this.customers.get(customerId) === businessId);
  }
  tag(_businessId: BusinessId, customerId: CustomerId, tagId: TagId) {
    const key = `${customerId}:${tagId}`;
    const added = !this.links.has(key);
    this.links.add(key);
    return Promise.resolve(added);
  }
  untag(_businessId: BusinessId, customerId: CustomerId, tagId: TagId) {
    return Promise.resolve(this.links.delete(`${customerId}:${tagId}`));
  }
}

describe("tags", () => {
  let tags: InMemoryTags;
  const customerId = customerIdSchema.parse(randomUUID());

  beforeEach(() => {
    tags = new InMemoryTags();
    tags.customers.set(customerId, business.id);
  });

  it("creates a tag once per name, whatever the case", async () => {
    const vip = await createTag({ tags, ids }, { businessId: business.id, name: "  VIP " });
    expect(vip).toMatchObject({ ok: true, value: { name: "VIP" } });
    expect(await createTag({ tags, ids }, { businessId: business.id, name: "vip" })).toEqual({
      ok: false,
      error: { code: "tag_exists" },
    });
    // Another business may use the same name.
    expect(await createTag({ tags, ids }, { businessId: other.id, name: "vip" })).toMatchObject({
      ok: true,
    });
    expect(await createTag({ tags, ids }, { businessId: business.id, name: " " })).toEqual({
      ok: false,
      error: { code: "invalid_tag" },
    });
  });

  it("tags and untags a customer; repeating changes nothing", async () => {
    const created = await createTag({ tags, ids }, { businessId: business.id, name: "Vecinos" });
    if (!created.ok) throw new Error("tag");
    const input = { businessId: business.id, customerId, tagId: created.value.id, tagged: true };
    expect(await setCustomerTag({ tags }, input)).toEqual({ ok: true, value: { changed: true } });
    expect(await setCustomerTag({ tags }, input)).toEqual({ ok: true, value: { changed: false } });
    expect(await setCustomerTag({ tags }, { ...input, tagged: false })).toEqual({
      ok: true,
      value: { changed: true },
    });
  });

  it("refuses a tag or customer of another business, and deletes a tag", async () => {
    const created = await createTag({ tags, ids }, { businessId: business.id, name: "Vecinos" });
    if (!created.ok) throw new Error("tag");
    const tagId = created.value.id;
    expect(
      await setCustomerTag({ tags }, { businessId: other.id, customerId, tagId, tagged: true }),
    ).toEqual({ ok: false, error: { code: "tag_not_found" } });
    expect(
      await setCustomerTag(
        { tags },
        {
          businessId: business.id,
          customerId: customerIdSchema.parse(randomUUID()),
          tagId,
          tagged: true,
        },
      ),
    ).toEqual({ ok: false, error: { code: "customer_not_found" } });
    expect(await deleteTag({ tags }, { businessId: business.id, tagId })).toMatchObject({
      ok: true,
    });
    expect(
      await deleteTag(
        { tags },
        { businessId: business.id, tagId: tagIdSchema.parse(randomUUID()) },
      ),
    ).toEqual({ ok: false, error: { code: "tag_not_found" } });
  });
});

describe("eraseCustomer", () => {
  const customerId = customerIdSchema.parse(randomUUID());
  const card = (platform: Card["platform"]): Card => ({
    id: cardIdSchema.parse(randomUUID()),
    businessId: business.id,
    branchId: branch.id,
    programId: program.id,
    customerId,
    publicToken: publicTokenSchema.parse("t".repeat(43)),
    stamps: 4,
    cycle: 2,
    status: "in_progress",
    platform,
    createdAt: new Date("2026-12-01T12:00:00.000Z"),
  });

  function repository(target: ErasureTarget | null) {
    const erased: Parameters<CustomerErasureRepository["erase"]>[0][] = [];
    const erasure: CustomerErasureRepository = {
      lock: (businessId) => Promise.resolve(businessId === business.id ? target : null),
      erase: (change) => {
        erased.push(change);
        return Promise.resolve();
      },
    };
    return { erasure, erased };
  }

  it("voids every card and emits one CustomerErased event with them", async () => {
    const cards = [card("google"), card("apple")];
    const { erasure, erased } = repository({ erasedAt: null, cards });
    const result = await eraseCustomer(
      { erasure, clock, ids },
      { businessId: business.id, customerId },
    );
    expect(result.ok).toBe(true);
    expect(erased).toHaveLength(1);
    expect(erased[0]?.voidedCards.map((c) => c.status)).toEqual(["voided", "voided"]);
    expect(erased[0]?.event).toMatchObject({
      type: "CustomerErased",
      businessId: business.id,
      payload: {
        customerId,
        cards: [
          { cardId: cards[0]?.id, platform: "google" },
          { cardId: cards[1]?.id, platform: "apple" },
        ],
      },
    });
  });

  it("refuses an unknown customer, another business and a second erasure", async () => {
    const { erasure, erased } = repository({ erasedAt: new Date(), cards: [] });
    expect(
      await eraseCustomer({ erasure, clock, ids }, { businessId: business.id, customerId }),
    ).toEqual({ ok: false, error: { code: "already_erased" } });
    expect(
      await eraseCustomer({ erasure, clock, ids }, { businessId: other.id, customerId }),
    ).toEqual({
      ok: false,
      error: { code: "customer_not_found" },
    });
    expect(erased).toEqual([]);
  });
});

describe("CSV export", () => {
  it("neutralizes cells a spreadsheet would run as formulas", () => {
    for (const formula of ["=1+1", "+54911", "-2", "@SUM(A1)", "\tx", "\rx"]) {
      expect(csvCell(formula).replace(/^"/, "")).toMatch(/^'/);
    }
    expect(csvCell("Ana")).toBe("Ana");
    expect(csvCell(-2)).toBe("-2");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('Pérez, "la del 5"')).toBe('"Pérez, ""la del 5"""');
    expect(toCsv(["a", "b"], [["x", null]])).toBe("a,b\r\nx,\r\n");
  });
});

describe("insight periods", () => {
  it("rolls back from now, by day or by week", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    expect(periodRange("7d", now)).toEqual({
      from: new Date("2026-12-10T12:00:00.000Z"),
      to: now,
      bucket: "day",
    });
    expect(periodRange("12m", now).bucket).toBe("week");
    expect(insightPeriodSchema.parse("whatever")).toBe("30d");
  });

  it("return rate is null without stamped cards", () => {
    expect(returnRate({ stampedCards: 0, returningCards: 0 })).toBeNull();
    expect(returnRate({ stampedCards: 4, returningCards: 1 })).toBe(0.25);
  });
});
