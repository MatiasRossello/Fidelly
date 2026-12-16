import { foreignKey, index, pgTable, primaryKey, text, unique, uuid } from "drizzle-orm/pg-core";
import { customers } from "./customers-and-cards";
import { businesses, timestamptz } from "./foundation";

/* Typed mirror of migration 20261217120000_tags_erasure_insights.sql (ADR 0002). */

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.id, table.businessId)],
);

export const customerTags = pgTable(
  "customer_tags",
  {
    customerId: uuid("customer_id").notNull(),
    tagId: uuid("tag_id").notNull(),
    businessId: uuid("business_id").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.customerId, table.tagId] }),
    foreignKey({
      columns: [table.customerId, table.businessId],
      foreignColumns: [customers.id, customers.businessId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.tagId, table.businessId],
      foreignColumns: [tags.id, tags.businessId],
    }).onDelete("cascade"),
    index("customer_tags_tag_id_idx").on(table.tagId),
    index("customer_tags_business_id_idx").on(table.businessId),
  ],
);
