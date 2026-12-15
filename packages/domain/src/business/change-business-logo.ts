import type { AssetStorage } from "../ports/asset-storage";
import type { BusinessRepository } from "../ports/business-repository";
import type { IdGenerator } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import type { BusinessId } from "../shared/ids";
import { inspectPng, type ImageError } from "../shared/image";
import { err, ok, type Result } from "../shared/result";
import type { Business } from "./business";
import type { Change } from "./update-business-settings";

export type ChangeBusinessLogoError =
  ImageError | DomainError<"business_not_found" | "upload_failed">;

/**
 * Validates the PNG, stores it under the business folder with a fresh name (so caches and
 * wallet passes never serve a stale logo) and points the business at it. `data: null` removes
 * the logo. Old files are kept: deleting them is not transactional with the database.
 */
export async function changeBusinessLogo(
  deps: {
    readonly businesses: BusinessRepository;
    readonly assets: AssetStorage;
    readonly ids: IdGenerator;
  },
  input: { readonly businessId: BusinessId; readonly data: Uint8Array | null },
): Promise<Result<Change<Business>, ChangeBusinessLogoError>> {
  const before = await deps.businesses.findById(input.businessId);
  if (!before) return err(domainError("business_not_found"));

  let logoPath: string | null = null;
  if (input.data) {
    const png = inspectPng(input.data);
    if (!png.ok) return png;
    logoPath = `${before.id}/logo-${deps.ids.uuid()}.png`;
    const uploaded = await deps.assets.upload(logoPath, input.data);
    if (!uploaded.ok) return uploaded;
  }
  if (before.logoPath === logoPath) return ok({ before, after: before });
  await deps.businesses.setLogo(before.id, logoPath);
  return ok({ before, after: { ...before, logoPath } });
}
