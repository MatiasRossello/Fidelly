import type { BusinessRepository } from "../ports/business-repository";
import { domainError, type DomainError } from "../shared/errors";
import type { BusinessId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";
import { businessNameSchema, type Business } from "./business";

export interface RenameBusinessInput {
  readonly businessId: BusinessId;
  readonly name: string;
}

export type RenameBusinessError = DomainError<"invalid_business_name" | "business_not_found">;

export interface BusinessChange {
  readonly before: Business;
  readonly after: Business;
}

/** Renames the owner's business (Ajustes → datos del comercio). Returns before/after for the audit. */
export async function renameBusiness(
  deps: { readonly businesses: BusinessRepository },
  input: RenameBusinessInput,
): Promise<Result<BusinessChange, RenameBusinessError>> {
  const name = businessNameSchema.safeParse(input.name);
  if (!name.success) return err(domainError("invalid_business_name"));

  const before = await deps.businesses.findById(input.businessId);
  if (!before) return err(domainError("business_not_found"));

  if (before.name === name.data) return ok({ before, after: before });
  await deps.businesses.rename(before.id, name.data);
  return ok({ before, after: { ...before, name: name.data } });
}
