import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { sentryEnvironment, sentryOptions } from "./sentry/options";

// Zod probes `new Function` to compile parsers; the strict CSP blocks eval (CLAUDE.md §6.6) and
// the browser reports a violation even though Zod catches it. Runs before the app loads.
z.config({ jitless: true });

// No Session Replay: it would record what customers and owners type (CLAUDE.md §6.9).
Sentry.init(
  sentryOptions(
    process.env.NEXT_PUBLIC_SENTRY_DSN,
    sentryEnvironment(process.env.NEXT_PUBLIC_VERCEL_ENV),
  ),
);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
