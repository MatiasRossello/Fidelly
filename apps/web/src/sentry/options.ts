import type {
  Breadcrumb,
  BrowserOptions,
  ErrorEvent,
  ExhaustiveDataCollection,
} from "@sentry/nextjs";
import { scrub, scrubString } from "@/lib/scrub";

/** Removes personal data from an error event before it leaves the process (CLAUDE.md §6.9). */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.message) event.message = scrubString(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubString(exception.value);
    for (const frame of exception.stacktrace?.frames ?? []) {
      if (frame.context_line) frame.context_line = scrubString(frame.context_line);
      if (frame.pre_context) frame.pre_context = frame.pre_context.map(scrubString);
      if (frame.post_context) frame.post_context = frame.post_context.map(scrubString);
    }
  }
  // The host name of a developer machine identifies a person; Vercel hosts are anonymous anyway.
  delete event.server_name;
  if (event.request) {
    const { url, query_string: query, headers, data } = event.request;
    event.request = {
      ...(url ? { url: scrubString(url) } : {}),
      ...(typeof query === "string" ? { query_string: scrubString(query) } : {}),
      ...(headers ? { headers: scrub(headers) } : {}),
      ...(data === undefined ? {} : { data: "[redacted]" }),
      ...(event.request.method ? { method: event.request.method } : {}),
    };
  }
  // Never who: the panel has one owner per business and the id is in our own audit log.
  delete event.user;
  if (event.extra) event.extra = scrub(event.extra);
  if (event.tags) event.tags = scrub(event.tags);
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
  return event;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  return {
    ...breadcrumb,
    ...(breadcrumb.message ? { message: scrubString(breadcrumb.message) } : {}),
    ...(breadcrumb.data ? { data: scrub(breadcrumb.data) } : {}),
  };
}

/**
 * What the SDK may collect on its own (Sentry v11 replaced sendDefaultPii with this; its
 * defaults collect almost everything). All off. `ExhaustiveDataCollection` makes the build fail
 * when an SDK update adds a category, so each new one is a conscious decision.
 */
export const dataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

type SharedOptions = Pick<
  BrowserOptions,
  | "dsn"
  | "enabled"
  | "environment"
  | "dataCollection"
  | "tracesSampleRate"
  | "beforeSend"
  | "beforeBreadcrumb"
  | "beforeSendLog"
  | "beforeSendSpan"
>;

/**
 * Options shared by the browser, Node and edge SDKs: errors, tracing and logs, never default
 * PII, every payload scrubbed. Without a DSN the SDK stays off.
 */
export function sentryOptions(dsn: string | undefined, environment: string): SharedOptions {
  return {
    dsn,
    enabled: Boolean(dsn),
    environment,
    dataCollection,
    tracesSampleRate: environment === "production" ? 0.1 : 1,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
    beforeSendLog: (log) => ({
      ...log,
      message: typeof log.message === "string" ? scrubString(log.message) : log.message,
      ...(log.attributes ? { attributes: scrub(log.attributes) } : {}),
    }),
    beforeSendSpan: (span) => ({
      ...span,
      name: scrubString(span.name),
      attributes: scrub(span.attributes),
    }),
  };
}

/** Vercel's environment name, or "local". */
export function sentryEnvironment(vercelEnv: string | undefined): string {
  return vercelEnv ?? "local";
}
