import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { branches, programs } from "./branches-and-programs";
import { cards } from "./customers-and-cards";
import { timestamptz } from "./foundation";
import { tags } from "./tags";

/* Typed mirror of migration 20261218120000_birthdays_campaigns_proximity.sql (ADR 0002). */

export const birthdayBenefits = pgTable(
  "birthday_benefits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id").notNull(),
    cardId: uuid("card_id").notNull(),
    programId: uuid("program_id").notNull(),
    year: smallint("year").notNull(),
    benefitText: text("benefit_text").notNull(),
    grantedAt: timestamptz("granted_at").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    redeemedAt: timestamptz("redeemed_at"),
    redeemKey: uuid("redeem_key"),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
    foreignKey({
      columns: [t.programId, t.businessId],
      foreignColumns: [programs.id, programs.businessId],
    }),
    unique().on(t.cardId, t.year),
    unique().on(t.businessId, t.redeemKey),
    index("birthday_benefits_business_idx").on(t.businessId),
  ],
);

export const campaignStatus = pgEnum("campaign_status", ["sending", "sent"]);

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    tagId: uuid("tag_id"),
    message: text("message").notNull(),
    localDate: date("local_date").notNull(),
    recipients: integer("recipients").notNull(),
    status: campaignStatus("status").notNull().default("sending"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    sentAt: timestamptz("sent_at"),
  },
  (t) => [
    foreignKey({
      columns: [t.branchId, t.businessId],
      foreignColumns: [branches.id, branches.businessId],
    }),
    foreignKey({ columns: [t.tagId, t.businessId], foreignColumns: [tags.id, tags.businessId] }),
    unique().on(t.branchId, t.localDate),
    unique().on(t.id, t.businessId),
    index("campaigns_business_created_idx").on(t.businessId, t.createdAt),
  ],
);

export const campaignDeliveries = pgTable(
  "campaign_deliveries",
  {
    campaignId: uuid("campaign_id").notNull(),
    cardId: uuid("card_id").notNull(),
    businessId: uuid("business_id").notNull(),
    notified: boolean("notified").notNull(),
    deliveredAt: timestamptz("delivered_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.campaignId, t.cardId] }),
    foreignKey({
      columns: [t.campaignId, t.businessId],
      foreignColumns: [campaigns.id, campaigns.businessId],
    }),
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
    index("campaign_deliveries_card_idx").on(t.cardId, t.deliveredAt),
  ],
);

export const branchPresence = pgTable(
  "branch_presence",
  {
    branchId: uuid("branch_id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    locationPublished: boolean("location_published").notNull(),
    changedAt: timestamptz("changed_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.branchId, t.businessId],
      foreignColumns: [branches.id, branches.businessId],
    }),
  ],
);
