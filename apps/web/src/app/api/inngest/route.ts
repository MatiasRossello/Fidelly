import { createFunctions, inngest } from "@fidelly/jobs";
import { serve } from "inngest/next";
import { env } from "@/env";
import { BRAND_ASSETS_BUCKET } from "@/lib/assets";
import { database } from "@/server/db";
import { apnsConfig } from "@/server/apple-wallet";
import { googleWalletConfig } from "@/server/google-wallet";

/**
 * Inngest endpoint (CLAUDE.md §6.4). In cloud mode the SDK verifies the signature of every
 * request with INNGEST_SIGNING_KEY and rejects the rest; the proxy does not run on /api.
 */
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: createFunctions({
    database: database(),
    storage: {
      url: env.NEXT_PUBLIC_SUPABASE_URL,
      secretKey: env.SUPABASE_SECRET_KEY,
      bucket: BRAND_ASSETS_BUCKET,
    },
    google: googleWalletConfig(),
    apple: apnsConfig(),
  }),
});
