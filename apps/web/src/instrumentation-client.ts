import * as Sentry from "@sentry/nextjs";
import { sentryEnvironment, sentryOptions } from "./sentry/options";

// No Session Replay: it would record what customers and owners type (CLAUDE.md §6.9).
Sentry.init(
  sentryOptions(
    process.env.NEXT_PUBLIC_SENTRY_DSN,
    sentryEnvironment(process.env.NEXT_PUBLIC_VERCEL_ENV),
  ),
);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
