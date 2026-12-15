import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// INNGEST_DEV=1 puts the Inngest SDK in dev mode (local dev server, no signature check).
// Anywhere else (Vercel, CI against the cloud) the keys are mandatory.
const inngestCloudMode = !process.env.INNGEST_DEV || process.env.INNGEST_DEV === "0";

/**
 * Environment variables, validated when the app builds or starts (CLAUDE.md §6.1).
 * A missing or malformed required variable stops `next build`. No secret uses NEXT_PUBLIC_.
 * Names and purpose: apps/web/.env.example.
 */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    UPSTASH_REDIS_REST_URL: z.url(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
    // Only needed to upload source maps during the build.
    SENTRY_AUTH_TOKEN: z.string().min(1).optional(),
    SENTRY_ORG: z.string().min(1).optional(),
    SENTRY_PROJECT: z.string().min(1).optional(),
    INNGEST_DEV: z.enum(["0", "1"]).optional(),
    RATE_LIMIT_NAMESPACE: z
      .string()
      .regex(/^[a-z0-9-]{1,40}$/)
      .optional(),
    INNGEST_EVENT_KEY: inngestCloudMode ? z.string().min(1) : z.string().min(1).optional(),
    INNGEST_SIGNING_KEY: inngestCloudMode ? z.string().min(1) : z.string().min(1).optional(),
    INNGEST_SIGNING_KEY_FALLBACK: z.string().min(1).optional(),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_SENTRY_DSN: z.url(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  },
  emptyStringAsUndefined: true,
  // `next typegen` only reads the route tree to generate types; dev, build and start validate.
  skipValidation: process.argv.includes("typegen"),
});
