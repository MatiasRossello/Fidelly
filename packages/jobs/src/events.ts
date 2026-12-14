import { eventType } from "inngest";
import { z } from "zod";

/** Health check of the whole pipeline: app → Inngest → function → step. */
export const systemPing = eventType("system/ping", {
  schema: z.object({ requestedAt: z.iso.datetime() }),
});
