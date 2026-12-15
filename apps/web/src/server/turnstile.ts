import "server-only";
import { z } from "zod";
import { env } from "@/env";
import { logger } from "@/server/logger";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const answerSchema = z.object({
  success: z.boolean(),
  "error-codes": z.array(z.string()).optional(),
});

/**
 * Server-side Turnstile check (CLAUDE.md §6.4). The browser's token proves nothing until
 * Cloudflare confirms it; tokens are single use. Any failure to ask counts as "not human".
 */
export async function verifyTurnstile(token: string, ip: string | null): Promise<boolean> {
  if (token === "") return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const response = await fetch(SITEVERIFY, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const answer = answerSchema.safeParse(await response.json());
    if (!answer.success) return false;
    if (!answer.data.success) {
      logger.warn("turnstile.rejected", { codes: answer.data["error-codes"]?.join(",") ?? "" });
    }
    return answer.data.success;
  } catch (error) {
    logger.error("turnstile.unreachable", error);
    return false;
  }
}
