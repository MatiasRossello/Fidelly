import { z } from "zod";
import { hexColorSchema, type HexColor } from "../shared/color";
import type { DomainEvent } from "../shared/events";
import type { BusinessId, UserId } from "../shared/ids";
import { localeSchema, type Locale } from "../shared/locale";

export const BUSINESS_NAME_MIN_LENGTH = 2;
export const BUSINESS_NAME_MAX_LENGTH = 80;

export const businessNameSchema = z
  .string()
  .trim()
  .normalize()
  .min(BUSINESS_NAME_MIN_LENGTH)
  .max(BUSINESS_NAME_MAX_LENGTH)
  .brand<"BusinessName">();
export type BusinessName = z.infer<typeof businessNameSchema>;

export const businessStatuses = ["pending", "active", "suspended"] as const;
export type BusinessStatus = (typeof businessStatuses)[number];

/**
 * Business category ("rubro"), chosen at sign-up. Same list as the database check
 * (migration 20261218130000_business_category).
 */
export const businessCategories = [
  "cafe",
  "restaurant",
  "bakery",
  "ice_cream",
  "hair_barber",
  "beauty",
  "clothing",
  "grocery",
  "other",
] as const;
export const businessCategorySchema = z.enum(businessCategories);
export type BusinessCategory = z.infer<typeof businessCategorySchema>;

/** Roles inside a business. Only `owner` exists today (CLAUDE.md §5.3). */
export const memberRoles = ["owner"] as const;
export type MemberRole = (typeof memberRoles)[number];

/** Brand palette defaults ("Violet & Butter", CLAUDE.md §7) for a new business. */
export const DEFAULT_BRAND_PRIMARY = "#603BC2" as HexColor;
export const DEFAULT_BRAND_SECONDARY = "#FFE08A" as HexColor;

/**
 * Optional text: blank becomes null. Null is also accepted, so parsing an already parsed value
 * gives the same value (the action wrapper and the use case both parse).
 */
export const optionalText = <T extends z.ZodType<string, string>>(schema: T) =>
  z
    .string()
    .trim()
    .nullable()
    .transform((value) => (value === "" ? null : value))
    .pipe(schema.nullable());

/** Same limit as the database checks (30 characters, the "+" included). */
export const phoneSchema = z
  .string()
  .max(30)
  .regex(/^\+?[0-9 ()-]{6,30}$/);

export const businessContactSchema = z.object({
  email: optionalText(z.email().max(254)),
  phone: optionalText(phoneSchema),
  // The scheme is checked case-insensitively by the URL parser; the database expects lower case.
  website: optionalText(
    z
      .url({ protocol: /^https$/ })
      .max(200)
      .transform((value) => value.replace(/^https:/i, "https:")),
  ),
  instagram: optionalText(z.string().regex(/^@?[A-Za-z0-9._]{1,30}$/)),
});
export type BusinessContact = z.infer<typeof businessContactSchema>;

/** What the owner edits in Ajustes → Comercio (CLAUDE.md §2.1). */
export const businessSettingsSchema = z.object({
  name: businessNameSchema,
  defaultLocale: localeSchema,
  brandPrimary: hexColorSchema,
  brandSecondary: hexColorSchema,
  contact: businessContactSchema,
});
export type BusinessSettings = z.infer<typeof businessSettingsSchema>;

/**
 * Birthday benefit (CLAUDE.md §2.4): one setting for the whole business, the same all year
 * round, whatever the program of each card (ADR 0011).
 */
export const BIRTHDAY_TEXT_MAX = 120;
export const birthdayBenefitSchema = z
  .object({
    enabled: z.boolean(),
    text: z.string().trim().normalize().max(BIRTHDAY_TEXT_MAX),
    validDays: z.number().int().min(1).max(60),
  })
  .superRefine((benefit, context) => {
    if (benefit.enabled && benefit.text === "") {
      context.addIssue({ code: "custom", message: "required", path: ["text"] });
    }
  });
export type BirthdayBenefitSettings = z.infer<typeof birthdayBenefitSchema>;
export const DEFAULT_BIRTHDAY_BENEFIT: BirthdayBenefitSettings = {
  enabled: false,
  text: "",
  validDays: 7,
};

export interface Business extends BusinessSettings {
  readonly birthday: BirthdayBenefitSettings;
  readonly id: BusinessId;
  readonly status: BusinessStatus;
  /** Null for businesses created before the category existed. */
  readonly category: BusinessCategory | null;
  /** Path of the logo in the brand assets storage, or null. */
  readonly logoPath: string | null;
  readonly createdAt: Date;
}

export type BusinessRegistered = DomainEvent<
  "BusinessRegistered",
  { readonly ownerId: UserId; readonly name: BusinessName; readonly defaultLocale: Locale }
>;
