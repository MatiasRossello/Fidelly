import {
  bigint,
  boolean,
  check,
  index,
  inet,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/*
 * Typed mirror of supabase/migrations (the source of truth, ADR 0002).
 * test/integration/schema-mirror.test.ts fails if this file drifts from the database.
 * Policies, grants and functions live only in the SQL migrations.
 */

export const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const memberRole = pgEnum("member_role", ["owner"]);
export const businessStatus = pgEnum("business_status", ["pending", "active", "suspended"]);
export const auditActorKind = pgEnum("audit_actor_kind", ["owner", "platform_admin"]);

export const businesses = pgTable(
  "businesses",
  {
    id: uuid("id").primaryKey(),
    name: text("name").notNull(),
    defaultLocale: text("default_locale").notNull().default("es"),
    category: text("category"),
    status: businessStatus("status").notNull().default("active"),
    logoPath: text("logo_path"),
    brandPrimary: text("brand_primary").notNull().default("#603BC2"),
    brandSecondary: text("brand_secondary").notNull().default("#FFE08A"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    websiteUrl: text("website_url"),
    instagram: text("instagram"),
    // Birthday benefit for the whole business (migration 20261219120000, ADR 0011).
    birthdayEnabled: boolean("birthday_enabled").notNull().default(false),
    birthdayText: text("birthday_text").notNull().default(""),
    birthdayValidDays: smallint("birthday_valid_days").notNull().default(7),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    deletedAt: timestamptz("deleted_at"),
  },
  (t) => [check("businesses_name_check", sql`char_length(${t.name}) between 2 and 80`)],
);

export const businessMembers = pgTable(
  "business_members",
  {
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(),
    role: memberRole("role").notNull().default("owner"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.businessId, t.userId] }),
    index("business_members_user_id_idx").on(t.userId),
  ],
);

export const platformAdmins = pgTable("platform_admins", {
  userId: uuid("user_id").primaryKey(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "restrict" }),
  actorUserId: uuid("actor_user_id").notNull(),
  actorKind: auditActorKind("actor_kind").notNull(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  ip: inet("ip"),
  userAgent: text("user_agent"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const outboxEvents = pgTable("outbox_events", {
  id: uuid("id").primaryKey(),
  businessId: uuid("business_id")
    .notNull()
    .references(() => businesses.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull(),
  occurredAt: timestamptz("occurred_at").notNull(),
  processedAt: timestamptz("processed_at"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
});

export const jobFailures = pgTable("job_failures", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  businessId: uuid("business_id").references(() => businesses.id, { onDelete: "set null" }),
  job: text("job").notNull(),
  payload: jsonb("payload"),
  error: text("error").notNull(),
  attempts: integer("attempts").notNull(),
  failedAt: timestamptz("failed_at").notNull().defaultNow(),
  resolvedAt: timestamptz("resolved_at"),
});
