import "server-only";
import { Redis } from "@upstash/redis";
import { env } from "@/env";

/** Upstash Redis (CLAUDE.md §3): rate limits and short-lived links. */
export const redis = new Redis({
  url: env.UPSTASH_REDIS_REST_URL,
  token: env.UPSTASH_REDIS_REST_TOKEN,
});

// Separate key spaces per Vercel environment; anything off Vercel (dev, local builds, CI) is
// "local", so test runs never touch production keys. Off Vercel, RATE_LIMIT_NAMESPACE gives
// each e2e run its own keys.
const environment =
  process.env.VERCEL_ENV ??
  (env.RATE_LIMIT_NAMESPACE ? `local-${env.RATE_LIMIT_NAMESPACE}` : "local");

/** Prefix of every key the app writes: `fidelly:<environment>:<area>`. */
export const redisKey = (area: string) => `fidelly:${environment}:${area}`;
