import {
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { cards, walletPlatform } from "./customers-and-cards";
import { timestamptz } from "./foundation";

/* Typed mirror of migration 20261216150000_stamps_and_redemptions.sql (ADR 0002). */

export const stampEventKind = pgEnum("stamp_event_kind", ["scan", "manual", "redeem"]);

export const stampEvents = pgTable(
  "stamp_events",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    cardId: uuid("card_id").notNull(),
    cycle: integer("cycle").notNull(),
    delta: smallint("delta").notNull(),
    kind: stampEventKind("kind").notNull(),
    reason: text("reason"),
    idempotencyKey: uuid("idempotency_key").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
    unique().on(t.businessId, t.idempotencyKey),
    index("stamp_events_card_created_idx").on(t.cardId, t.createdAt),
  ],
);

export const redemptions = pgTable(
  "redemptions",
  {
    stampEventId: uuid("stamp_event_id")
      .primaryKey()
      .references(() => stampEvents.id, { onDelete: "cascade" }),
    businessId: uuid("business_id").notNull(),
    cardId: uuid("card_id").notNull(),
    cycle: integer("cycle").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
    unique().on(t.cardId, t.cycle),
  ],
);

export const passNotifications = pgTable(
  "pass_notifications",
  {
    eventId: uuid("event_id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    cardId: uuid("card_id").notNull(),
    platform: walletPlatform("platform").notNull(),
    sentAt: timestamptz("sent_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
  ],
);
