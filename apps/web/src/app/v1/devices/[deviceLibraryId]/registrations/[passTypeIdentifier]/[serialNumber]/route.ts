import { registerDevice, unregisterDevice } from "@fidelly/wallet-apple";
import { z } from "zod";
import { publicRoute } from "@/server/public-route";
import { segments, withAppleWebService } from "../../../../../_service/apple";

const params = z.object({
  deviceLibraryId: segments.deviceLibraryId,
  passTypeIdentifier: segments.passTypeIdentifier,
  serialNumber: segments.serialNumber,
});

/** A device asks for updates of a pass: 201 new, 200 already registered, 401 bad token. */
export const POST = publicRoute({
  name: "apple.register",
  limit: "appleDevices",
  params,
  body: z.object({ pushToken: z.string().regex(/^[A-Za-z0-9]{1,200}$/) }),
  handler: ({ request, params: path, body }) =>
    withAppleWebService((deps) =>
      registerDevice(deps, {
        ...path,
        pushToken: body.pushToken,
        authorization: request.headers.get("authorization"),
      }),
    ),
});

/** The pass was removed from the device. */
export const DELETE = publicRoute({
  name: "apple.unregister",
  limit: "appleDevices",
  params,
  handler: ({ request, params: path }) =>
    withAppleWebService((deps) =>
      unregisterDevice(deps, { ...path, authorization: request.headers.get("authorization") }),
    ),
});
