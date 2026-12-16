import "server-only";
import type { RateLimitDecision, RateLimiter } from "@fidelly/domain";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";
import { env } from "@/env";

type Window = `${number} ${"s" | "m" | "h"}`;

const redis = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });

// Separate key spaces per Vercel environment; anything off Vercel (dev, local builds, CI) is
// "local", so test runs never consume production quotas. Off Vercel, RATE_LIMIT_NAMESPACE
// gives each e2e run its own counters (the limits still apply within the run).
const environment =
  process.env.VERCEL_ENV ??
  (env.RATE_LIMIT_NAMESPACE ? `local-${env.RATE_LIMIT_NAMESPACE}` : "local");

/** RateLimiter port backed by Upstash Redis (sliding window). */
class UpstashRateLimiter implements RateLimiter {
  private readonly ratelimit: Ratelimit;

  constructor(name: string, requests: number, window: Window) {
    this.ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: `fidelly:${environment}:rl:${name}`,
    });
  }

  async limit(key: string): Promise<RateLimitDecision> {
    const result = await this.ratelimit.limit(key);
    return {
      allowed: result.success,
      remaining: result.remaining,
      resetAt: new Date(result.reset),
    };
  }
}

/** Limits for unauthenticated auth endpoints and signed-in actions (CLAUDE.md §6.3). */
export const rateLimits = {
  /** Every public action, per IP and action name. */
  publicIp: new UpstashRateLimiter("public-ip", 30, "10 m"),
  /** Apple Wallet devices, per IP: many iPhones can share a carrier IP (CLAUDE.md §6.4). */
  appleDevices: new UpstashRateLimiter("apple-devices", 300, "10 m"),
  /** Customer sign-ups per IP (CLAUDE.md §6.4): a counter sees one customer, rarely many. */
  enrollmentIp: new UpstashRateLimiter("enrollment-ip", 10, "10 m"),
  /** Sign-ups per hashed email, from any IP. */
  enrollmentEmail: new UpstashRateLimiter("enrollment-email", 3, "1 h"),
  /** Login attempts per email, from any IP. */
  loginEmail: new UpstashRateLimiter("login-email", 5, "15 m"),
  /** Password reset emails per address. */
  recoveryEmail: new UpstashRateLimiter("recovery-email", 3, "1 h"),
  /** Signed-in actions, per user and action name. */
  user: new UpstashRateLimiter("user", 60, "10 m"),
  /** Counter actions (scan, stamp, redeem), per user and action: a busy shift, not a script. */
  counter: new UpstashRateLimiter("counter", 600, "10 m"),
  /** 2FA code attempts per user. */
  mfaUser: new UpstashRateLimiter("mfa-user", 5, "5 m"),
} satisfies Record<string, RateLimiter>;

/** Emails are hashed before they reach Redis: no personal data in the rate limiter. */
export function emailKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}
