import {
  boolean,
  customType,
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
import { businesses, timestamptz } from "./foundation";

/* Typed mirror of migration 20261215180000_customers_and_cards.sql (ADR 0002). */

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email"),
    birthDate: date("birth_date", { mode: "string" }),
    privacyAcceptedAt: timestamptz("privacy_accepted_at").notNull(),
    privacyTextVersion: text("privacy_text_version").notNull(),
    marketingConsentAt: timestamptz("marketing_consent_at"),
    marketingTextVersion: text("marketing_text_version"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    erasedAt: timestamptz("erased_at"),
  },
  (t) => [
    foreignKey({
      columns: [t.branchId, t.businessId],
      foreignColumns: [branches.id, branches.businessId],
    }),
    unique().on(t.id, t.branchId, t.businessId),
    index("customers_business_id_idx").on(t.businessId),
  ],
);

export const cardStatus = pgEnum("card_status", ["in_progress", "reward_available", "voided"]);
export const walletPlatform = pgEnum("wallet_platform", ["apple", "google"]);

export const cards = pgTable(
  "cards",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    programId: uuid("program_id").notNull(),
    customerId: uuid("customer_id").notNull(),
    publicToken: text("public_token").notNull().unique(),
    stamps: smallint("stamps").notNull().default(0),
    cycle: integer("cycle").notNull().default(1),
    status: cardStatus("status").notNull().default("in_progress"),
    platform: walletPlatform("platform"),
    walletRemovedAt: timestamptz("wallet_removed_at"),
    lastStampAt: timestamptz("last_stamp_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.programId, t.branchId, t.businessId],
      foreignColumns: [programs.id, programs.branchId, programs.businessId],
    }),
    foreignKey({
      columns: [t.customerId, t.branchId, t.businessId],
      foreignColumns: [customers.id, customers.branchId, customers.businessId],
    }),
    unique().on(t.id, t.businessId),
    index("cards_business_id_idx").on(t.businessId),
  ],
);

export const googleClasses = pgTable(
  "google_classes",
  {
    programId: uuid("program_id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    classId: text("class_id").notNull().unique(),
    contentHash: text("content_hash").notNull(),
    syncedAt: timestamptz("synced_at").notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.programId, t.businessId],
      foreignColumns: [programs.id, programs.businessId],
    }),
  ],
);

export const googleObjects = pgTable(
  "google_objects",
  {
    cardId: uuid("card_id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    objectId: text("object_id").notNull().unique(),
    state: text("state").notNull(),
    contentHash: text("content_hash").notNull(),
    syncedAt: timestamptz("synced_at").notNull(),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
  ],
);

export const applePasses = pgTable(
  "apple_passes",
  {
    cardId: uuid("card_id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    serialNumber: text("serial_number").notNull().unique(),
    authTokenHash: bytea("auth_token_hash").notNull(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    voided: boolean("voided").notNull().default(false),
  },
  (t) => [
    foreignKey({ columns: [t.cardId, t.businessId], foreignColumns: [cards.id, cards.businessId] }),
  ],
);

export const appleRegistrations = pgTable(
  "apple_registrations",
  {
    deviceLibraryId: text("device_library_id").notNull(),
    serialNumber: text("serial_number")
      .notNull()
      .references(() => applePasses.serialNumber, { onDelete: "cascade" }),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    pushToken: text("push_token").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.deviceLibraryId, t.serialNumber] })],
);
