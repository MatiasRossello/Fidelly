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
    // service_role for background jobs only (Storage uploads of pass images, CLAUDE.md §6.2).
    SUPABASE_SECRET_KEY: z.string().min(1),
    // Cloudflare Turnstile on the public sign-up (CLAUDE.md §6.4).
    TURNSTILE_SECRET_KEY: z.string().min(1),
    // Google Wallet (CLAUDE.md §4.5). Without them Android passes are not issued nor synced.
    GOOGLE_WALLET_ISSUER_ID: z
      .string()
      .regex(/^\d{10,25}$/)
      .optional(),
    // Service account key JSON, base64-encoded.
    GOOGLE_WALLET_SERVICE_ACCOUNT_KEY: z.base64().optional(),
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
    // Apple Wallet (CLAUDE.md §4.4). Without the pass type the web service answers 404.
    APPLE_PASS_TYPE_IDENTIFIER: z
      .string()
      .regex(/^pass\.[A-Za-z0-9.-]+$/)
      .optional(),
    APPLE_TEAM_IDENTIFIER: z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
    // Derives each pass's authentication token; 32 or more random bytes.
    APPLE_PASS_AUTH_SECRET: z.string().min(43).optional(),
    // Feature flag: signing and APNs turn on when the certificate values exist (PEM in base64).
    APPLE_WWDR_CERT_BASE64: z.base64().optional(),
    APPLE_SIGNER_CERT_BASE64: z.base64().optional(),
    APPLE_SIGNER_KEY_BASE64: z.base64().optional(),
    APPLE_SIGNER_KEY_PASSPHRASE: z.string().min(1).optional(),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_SENTRY_DSN: z.url(),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  },
  emptyStringAsUndefined: true,
  // `next typegen` only reads the route tree to generate types; dev, build and start validate.
  skipValidation: process.argv.includes("typegen"),
});
