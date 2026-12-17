import type { BusinessRepository } from "../ports/business-repository";
import { domainError, type DomainError } from "../shared/errors";
import type { BusinessId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import { birthdayBenefitSchema, type BirthdayBenefitSettings } from "./business";
import type { Change } from "./update-business-settings";

export type UpdateBirthdayBenefitError = DomainError<"invalid_birthday" | "business_not_found">;

/**
 * Ajustes → Comercio → Cumpleaños (CLAUDE.md §2.4, ADR 0011). Returns before/after for the
 * audit; nothing is written when nothing changed. Benefits already granted keep their text.
 */
export async function updateBirthdayBenefit(
  deps: { readonly businesses: BusinessRepository },
  input: { readonly businessId: BusinessId; readonly birthday: unknown },
): Promise<Result<Change<BirthdayBenefitSettings>, UpdateBirthdayBenefitError>> {
  const parsed = birthdayBenefitSchema.safeParse(input.birthday);
  if (!parsed.success) return err(domainError("invalid_birthday"));
  const business = await deps.businesses.findById(input.businessId);
  if (!business) return err(domainError("business_not_found"));
  const before = business.birthday;
  const after = parsed.data;
  if (JSON.stringify(before) === JSON.stringify(after)) return ok({ before, after: before });
  await deps.businesses.updateBirthdayBenefit(business.id, after);
  return ok({ before, after });
}
