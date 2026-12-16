import type { Coordinates, GeocodeQuery } from "../branch/branch";
import type { DomainError } from "../shared/errors";
import type { Result } from "../shared/result";

type Unavailable = DomainError<"geocoder_unavailable">;

/**
 * Address ↔ coordinates (CLAUDE.md §2.6). The owner always confirms the pin, so `null` (nothing
 * found) is a normal answer, not an error.
 */
export interface Geocoder {
  /** Address → approximate point, from the most precise answer to the town's centre. */
  geocode(query: GeocodeQuery): Promise<Result<Coordinates | null, Unavailable>>;
  /** Point → name of the town it is in (to fill an empty "Ciudad" after moving the pin). */
  locate(coordinates: Coordinates): Promise<Result<string | null, Unavailable>>;
}
