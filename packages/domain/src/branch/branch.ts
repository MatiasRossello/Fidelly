import { z } from "zod";
import { optionalText, phoneSchema } from "../business/business";
import type { BranchId, BusinessId } from "../shared/ids";
import { weeklyHoursSchema, type WeeklyHours } from "./hours";

/** The 24 Argentine jurisdictions. */
export const provinces = [
  "buenos_aires",
  "caba",
  "catamarca",
  "chaco",
  "chubut",
  "cordoba",
  "corrientes",
  "entre_rios",
  "formosa",
  "jujuy",
  "la_pampa",
  "la_rioja",
  "mendoza",
  "misiones",
  "neuquen",
  "rio_negro",
  "salta",
  "san_juan",
  "san_luis",
  "santa_cruz",
  "santa_fe",
  "santiago_del_estero",
  "tierra_del_fuego",
  "tucuman",
] as const;
export type Province = (typeof provinces)[number];

/** Argentine time zones only (market: Argentina) [SUPUESTO]. */
export const branchTimezones = [
  "America/Argentina/Buenos_Aires",
  "America/Argentina/Catamarca",
  "America/Argentina/Cordoba",
  "America/Argentina/Jujuy",
  "America/Argentina/La_Rioja",
  "America/Argentina/Mendoza",
  "America/Argentina/Rio_Gallegos",
  "America/Argentina/Salta",
  "America/Argentina/San_Juan",
  "America/Argentina/San_Luis",
  "America/Argentina/Tucuman",
  "America/Argentina/Ushuaia",
] as const;
export type BranchTimezone = (typeof branchTimezones)[number];
export const DEFAULT_BRANCH_TIMEZONE: BranchTimezone = "America/Argentina/Buenos_Aires";

export const addressSchema = z.object({
  street: z.string().trim().min(1).max(120),
  number: z.string().trim().min(1).max(10),
  city: z.string().trim().min(1).max(80),
  province: z.enum(provinces),
  /** Old 4-digit code or CPA (e.g. C1425ABC). */
  postalCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(\d{4}|[A-Z]\d{4}[A-Z]{3})$/),
  country: z.literal("AR").default("AR"),
});
export type Address = z.infer<typeof addressSchema>;

/** Inside Argentina's bounding box (continental, Tierra del Fuego and islands). */
export const coordinatesSchema = z.object({
  latitude: z.number().min(-56).max(-21),
  longitude: z.number().min(-74).max(-53),
});
export type Coordinates = z.infer<typeof coordinatesSchema>;

/** Only locations the owner confirmed on the map are stored (CLAUDE.md §2.6). */
export interface ConfirmedLocation extends Coordinates {
  readonly confirmedAt: Date;
}

export const branchDetailsSchema = z.object({
  name: z.string().trim().normalize().min(2).max(80),
  address: addressSchema,
  timezone: z.enum(branchTimezones),
  phone: optionalText(phoneSchema),
  hours: weeklyHoursSchema,
});
export type BranchDetails = z.infer<typeof branchDetailsSchema>;

export interface Branch extends BranchDetails {
  readonly id: BranchId;
  readonly businessId: BusinessId;
  /** Null until the owner confirms the pin: "Ubicación sin confirmar". */
  readonly location: ConfirmedLocation | null;
  readonly createdAt: Date;
}

export type { WeeklyHours };
