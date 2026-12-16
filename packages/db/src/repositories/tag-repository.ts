import "server-only";
import {
  businessIdSchema,
  tagIdSchema,
  type BusinessId,
  type CustomerId,
  type Tag,
  type TagId,
  type TagRepository,
} from "@fidelly/domain";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Transaction } from "../client";
import { customers, customerTags, tags } from "../schema";

const toTag = (row: typeof tags.$inferSelect): Tag => ({
  id: tagIdSchema.parse(row.id),
  businessId: businessIdSchema.parse(row.businessId),
  name: row.name,
});

/** Tags under the owner's RLS transaction (CLAUDE.md §2.7). */
export class DrizzleTagRepository implements TagRepository {
  constructor(private readonly tx: Transaction) {}

  async list(businessId: BusinessId): Promise<Tag[]> {
    const rows = await this.tx
      .select()
      .from(tags)
      .where(eq(tags.businessId, businessId))
      .orderBy(asc(tags.name));
    return rows.map(toTag);
  }

  async find(businessId: BusinessId, tagId: TagId): Promise<Tag | null> {
    const [row] = await this.tx
      .select()
      .from(tags)
      .where(and(eq(tags.id, tagId), eq(tags.businessId, businessId)));
    return row ? toTag(row) : null;
  }

  async insert(tag: Tag): Promise<void> {
    await this.tx.insert(tags).values({ id: tag.id, businessId: tag.businessId, name: tag.name });
  }

  async delete(tag: Tag): Promise<void> {
    await this.tx.delete(tags).where(and(eq(tags.id, tag.id), eq(tags.businessId, tag.businessId)));
  }

  async customerExists(businessId: BusinessId, customerId: CustomerId): Promise<boolean> {
    const [row] = await this.tx
      .select({ id: customers.id })
      .from(customers)
      .where(
        and(
          eq(customers.id, customerId),
          eq(customers.businessId, businessId),
          isNull(customers.erasedAt),
        ),
      );
    return row !== undefined;
  }

  async tag(businessId: BusinessId, customerId: CustomerId, tagId: TagId): Promise<boolean> {
    const added = await this.tx
      .insert(customerTags)
      .values({ businessId, customerId, tagId })
      .onConflictDoNothing()
      .returning({ tagId: customerTags.tagId });
    return added.length === 1;
  }

  async untag(businessId: BusinessId, customerId: CustomerId, tagId: TagId): Promise<boolean> {
    const removed = await this.tx
      .delete(customerTags)
      .where(
        and(
          eq(customerTags.businessId, businessId),
          eq(customerTags.customerId, customerId),
          eq(customerTags.tagId, tagId),
        ),
      )
      .returning({ tagId: customerTags.tagId });
    return removed.length === 1;
  }
}
