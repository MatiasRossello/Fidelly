import { updatedSerials } from "@fidelly/wallet-apple";
import { z } from "zod";
import { publicRoute } from "@/server/public-route";
import { segments, withAppleWebService } from "../../../../_service/apple";

/** Serial numbers of the device's passes changed since the last tag (204 when none). */
export const GET = publicRoute({
  name: "apple.serials",
  limit: "appleDevices",
  params: z.object({
    deviceLibraryId: segments.deviceLibraryId,
    passTypeIdentifier: segments.passTypeIdentifier,
  }),
  query: z.object({ passesUpdatedSince: z.string().max(32).optional() }),
  handler: ({ params: path, query }) =>
    withAppleWebService((deps) =>
      updatedSerials(deps, { ...path, passesUpdatedSince: query.passesUpdatedSince ?? null }),
    ),
});
