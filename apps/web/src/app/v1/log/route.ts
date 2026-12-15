import { z } from "zod";
import { logger } from "@/server/logger";
import { publicRoute } from "@/server/public-route";

/** Errors the device reports about our web service; logged (scrubbed) for diagnosis. */
export const POST = publicRoute({
  name: "apple.log",
  limit: "appleDevices",
  body: z.object({ logs: z.array(z.string().max(1000)).max(50) }),
  handler: ({ body }) => {
    logger.warn("apple.device_log", { entries: body.logs });
    return Promise.resolve(new Response(null, { status: 200 }));
  },
});
