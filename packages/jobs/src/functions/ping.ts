import "server-only";
import { inngest } from "../client";
import { systemPing } from "../events";

/** Example job (Fase 0): proves events reach a function and steps run with retries. */
export const ping = inngest.createFunction(
  { id: "system-ping", triggers: [systemPing], retries: 3 },
  async ({ event, step }) => {
    const pong = await step.run("pong", () => ({
      requestedAt: event.data.requestedAt,
      answeredAt: new Date().toISOString(),
    }));
    return pong;
  },
);
