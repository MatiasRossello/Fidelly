import type { DomainError } from "../shared/errors";
import type { Result } from "../shared/result";

/** Public brand images (logos, card covers). Paths always start with the business id. */
export interface AssetStorage {
  upload(path: string, data: Uint8Array): Promise<Result<void, DomainError<"upload_failed">>>;
}
