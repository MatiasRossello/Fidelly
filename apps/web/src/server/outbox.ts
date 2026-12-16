import "server-only";
import { InngestJobQueue } from "@fidelly/jobs";
import { after } from "next/server";
import { logger } from "@/server/logger";

const jobs = new InngestJobQueue();

/**
 * Asks the dispatcher to sync the wallets now instead of at the next minute (CLAUDE.md §4.3).
 * Runs after the response, so the action's transaction has committed and the owner never
 * waits for it; if it fails, the cron still picks the events up.
 */
export function nudgeOutbox(source: string): void {
  after(async () => {
    await jobs.enqueue({ name: "outbox/pending", data: {} }).catch((error: unknown) => {
      logger.warn(`${source}.enqueue_failed`, { error: String(error) });
    });
  });
}
