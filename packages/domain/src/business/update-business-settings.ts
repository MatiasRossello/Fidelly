import type { BusinessRepository } from "../ports/business-repository";
import { domainError, type DomainError } from "../shared/errors";
import type { BusinessId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import { businessSettingsSchema, type Business, type BusinessSettings } from "./business";

export interface Change<T> {
  readonly before: T;
  readonly after: T;
}

export type UpdateBusinessSettingsError = DomainError<"invalid_settings" | "business_not_found">;

function sameSettings(a: BusinessSettings, b: BusinessSettings): boolean {
  return JSON.stringify(settingsOf(a)) === JSON.stringify(settingsOf(b));
}

/** Only the editable settings, in a fixed key order (audit before/after). */
export function settingsOf(business: BusinessSettings): BusinessSettings {
  const { name, defaultLocale, brandPrimary, brandSecondary, contact } = business;
  return {
    name,
    defaultLocale,
    brandPrimary,
    brandSecondary,
    contact: {
      email: contact.email,
      phone: contact.phone,
      website: contact.website,
      instagram: contact.instagram,
    },
  };
}

/** Ajustes → Comercio. Returns before/after for the audit; no write when nothing changed. */
export async function updateBusinessSettings(
  deps: { readonly businesses: BusinessRepository },
  input: { readonly businessId: BusinessId; readonly settings: unknown },
): Promise<Result<Change<Business>, UpdateBusinessSettingsError>> {
  const settings = businessSettingsSchema.safeParse(input.settings);
  if (!settings.success) return err(domainError("invalid_settings"));

  const before = await deps.businesses.findById(input.businessId);
  if (!before) return err(domainError("business_not_found"));

  const after: Business = { ...before, ...settings.data };
  if (sameSettings(before, after)) return ok({ before, after: before });
  await deps.businesses.updateSettings(before.id, settings.data);
  return ok({ before, after });
}
