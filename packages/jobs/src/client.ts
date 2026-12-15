import "server-only";
import { Inngest } from "inngest";

/**
 * The only Inngest client (CLAUDE.md §3). Mode and keys are read by the SDK on each request:
 * - INNGEST_DEV=1: local Dev Server, no signatures (development only);
 * - otherwise cloud mode: INNGEST_SIGNING_KEY verifies every request from Inngest and
 *   INNGEST_EVENT_KEY authenticates the events we send. apps/web/src/env.ts requires both.
 */
export const inngest = new Inngest({ id: "fidelly" });
