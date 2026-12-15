import type { Address, Coordinates } from "../branch/branch";
import type { DomainError } from "../shared/errors";
import type { Result } from "../shared/result";

/**
 * Address → approximate coordinates (CLAUDE.md §2.6). The owner always confirms or moves the
 * pin, so `null` (address not found) is a normal answer, not an error.
 */
export interface Geocoder {
  geocode(
    address: Address,
  ): Promise<Result<Coordinates | null, DomainError<"geocoder_unavailable">>>;
}
