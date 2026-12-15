import { functions, inngest } from "@fidelly/jobs";
import { serve } from "inngest/next";

/**
 * Inngest endpoint (CLAUDE.md §6.4). In cloud mode the SDK verifies the signature of every
 * request with INNGEST_SIGNING_KEY and rejects the rest; the proxy does not run on /api.
 */
export const { GET, POST, PUT } = serve({ client: inngest, functions });
