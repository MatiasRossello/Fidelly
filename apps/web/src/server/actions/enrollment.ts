"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { DrizzleEnrollmentRepository, withAnon } from "@fidelly/db";
import { enrollCustomer, enrollmentFormSchema, presentEnrollment } from "@fidelly/domain";
import { InngestJobQueue } from "@fidelly/jobs";
import { z } from "zod";
import { platformOf } from "@/lib/platform";
import { database } from "@/server/db";
import { logger } from "@/server/logger";
import { emailKey, rateLimits } from "@/server/rate-limit";
import { ActionError, failWith, publicAction } from "@/server/safe-action";
import { verifyTurnstile } from "@/server/turnstile";
import { walletLinkFor } from "@/server/wallet-links";

const jobs = new InngestJobQueue();

const joinInputSchema = enrollmentFormSchema.extend({
  joinCode: z.string().max(20),
  // The form sends the checkbox as a boolean; unchecked is a field error, not a type error.
  privacyAccepted: z.boolean().refine((accepted) => accepted),
  turnstileToken: z.string().max(4096),
  /** Honeypot: hidden from people, filled by bots. */
  website: z.string().max(200),
});

/**
 * Customer sign-up from the branch's QR or link (CLAUDE.md §2.7, §6.4): rate limit per IP and
 * per hashed email, honeypot and Turnstile; runs as `anon` through the sign-up functions
 * (ADR 0007). New and existing emails get the same message (presentEnrollment).
 */
export const joinBranch = publicAction
  .metadata({ action: "enrollment.join" })
  .inputSchema(joinInputSchema)
  .action(async ({ parsedInput, ctx }) => {
    const { joinCode, turnstileToken, website, ...form } = parsedInput;
    const ip = ctx.request.ip ?? "unknown";
    const byIp = await rateLimits.enrollmentIp.limit(ip);
    if (!byIp.allowed) throw new ActionError("rate_limited");

    // A filled honeypot gets the usual answer and nothing is written.
    if (website !== "") return { message: "check_wallet" as const, walletLink: null };
    if (!(await verifyTurnstile(turnstileToken, ctx.request.ip))) {
      throw new ActionError("captcha_failed");
    }
    // Only after the captcha: otherwise anyone could use up someone else's email quota.
    const byEmail = await rateLimits.enrollmentEmail.limit(emailKey(form.email));
    if (!byEmail.allowed) throw new ActionError("rate_limited");
    const platform = platformOf(ctx.request.userAgent);
    if (platform === null) throw new ActionError("unsupported_device");

    const now = new Date();
    const result = await withAnon(database(), (tx) =>
      enrollCustomer(
        {
          enrollment: new DrizzleEnrollmentRepository(tx),
          clock: { now: () => now },
          ids: { uuid: () => randomUUID() },
          tokens: { random: (bytes) => randomBytes(bytes).toString("base64url") },
        },
        { joinCode, form, platform },
      ),
    );
    if (!result.ok) failWith(result.error);

    const outcome = result.value;
    if (outcome.kind === "issued") {
      // The cron dispatches the outbox anyway; this only makes the sync start sooner.
      await jobs.enqueue({ name: "outbox/pending", data: {} }).catch((error: unknown) => {
        logger.warn("enrollment.enqueue_failed", { error: String(error) });
      });
    }
    const { message } = presentEnrollment(outcome);
    return {
      message,
      walletLink: outcome.kind === "issued" ? walletLinkFor(outcome, now) : null,
    };
  });
