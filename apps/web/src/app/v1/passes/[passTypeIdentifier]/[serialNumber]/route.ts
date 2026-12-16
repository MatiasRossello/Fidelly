import { latestPass } from "@fidelly/wallet-apple";
import { z } from "zod";
import { publicRoute } from "@/server/public-route";
import { ifModifiedSince, segments, withAppleWebService } from "../../../_service/apple";

/** The latest version of a pass, signed (304 when the device already has it). */
export const GET = publicRoute({
  name: "apple.pass",
  limit: "appleDevices",
  params: z.object({
    passTypeIdentifier: segments.passTypeIdentifier,
    serialNumber: segments.serialNumber,
  }),
  handler: ({ request, params: path }) =>
    withAppleWebService((deps) =>
      latestPass(deps, {
        ...path,
        authorization: request.headers.get("authorization"),
        ifModifiedSince: ifModifiedSince(request.headers.get("if-modified-since")),
      }),
    ),
});
