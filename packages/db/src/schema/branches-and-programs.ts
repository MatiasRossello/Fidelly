import {
  boolean,
  doublePrecision,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { businesses, timestamptz } from "./foundation";

/* Typed mirror of migration 20261215120000_branches_and_programs.sql (ADR 0002). */

export const branches = pgTable(
  "branches",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    street: text("street").notNull(),
    streetNumber: text("street_number").notNull(),
    city: text("city").notNull(),
    province: text("province").notNull(),
    postalCode: text("postal_code").notNull(),
    country: text("country").notNull().default("AR"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    locationConfirmedAt: timestamptz("location_confirmed_at"),
    timezone: text("timezone").notNull().default("America/Argentina/Buenos_Aires"),
    phone: text("phone"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    deletedAt: timestamptz("deleted_at"),
  },
  (t) => [unique().on(t.id, t.businessId)],
);

export const branchHours = pgTable(
  "branch_hours",
  {
    branchId: uuid("branch_id").notNull(),
    businessId: uuid("business_id").notNull(),
    weekday: smallint("weekday").notNull(),
    opensMinute: smallint("opens_minute").notNull(),
    closesMinute: smallint("closes_minute").notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.branchId, t.businessId],
      foreignColumns: [branches.id, branches.businessId],
    }).onDelete("cascade"),
    index("branch_hours_business_id_idx").on(t.businessId),
  ],
);

export const programStatus = pgEnum("program_status", ["draft", "active", "archived"]);

export const programs = pgTable(
  "programs",
  {
    id: uuid("id").primaryKey(),
    businessId: uuid("business_id").notNull(),
    branchId: uuid("branch_id").notNull(),
    status: programStatus("status").notNull().default("draft"),
    name: text("name").notNull(),
    stampsRequired: smallint("stamps_required").notNull(),
    rewardDescription: text("reward_description").notNull(),
    backgroundColor: text("background_color").notNull(),
    foregroundColor: text("foreground_color").notNull(),
    labelColor: text("label_color").notNull(),
    stampIcon: text("stamp_icon").notNull(),
    logoPath: text("logo_path"),
    coverPath: text("cover_path"),
    proximityEnabled: boolean("proximity_enabled").notNull().default(false),
    proximityText: text("proximity_text").notNull().default(""),
    birthdayEnabled: boolean("birthday_enabled").notNull().default(false),
    birthdayText: text("birthday_text").notNull().default(""),
    birthdayValidDays: smallint("birthday_valid_days").notNull().default(7),
    minMinutesBetweenStamps: smallint("min_minutes_between_stamps").notNull().default(10),
    terms: text("terms").notNull().default(""),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    activatedAt: timestamptz("activated_at"),
    archivedAt: timestamptz("archived_at"),
  },
  (t) => [
    foreignKey({
      columns: [t.branchId, t.businessId],
      foreignColumns: [branches.id, branches.businessId],
    }).onDelete("cascade"),
  ],
);
