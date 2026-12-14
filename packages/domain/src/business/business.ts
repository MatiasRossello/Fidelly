import { z } from "zod";
import type { DomainEvent } from "../shared/events";
import type { BusinessId, UserId } from "../shared/ids";
import type { Locale } from "../shared/locale";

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

export const businessStatuses = ["active", "suspended"] as const;
export type BusinessStatus = (typeof businessStatuses)[number];

/** Roles inside a business. Only `owner` exists today (CLAUDE.md §5.3). */
export const memberRoles = ["owner"] as const;
export type MemberRole = (typeof memberRoles)[number];

export interface Business {
  readonly id: BusinessId;
  readonly name: BusinessName;
  readonly defaultLocale: Locale;
  readonly status: BusinessStatus;
  readonly createdAt: Date;
}

export type BusinessRegistered = DomainEvent<
  "BusinessRegistered",
  { readonly ownerId: UserId; readonly name: BusinessName; readonly defaultLocale: Locale }
>;
