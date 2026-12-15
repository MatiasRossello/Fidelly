import "server-only";
import * as Sentry from "@sentry/nextjs";
import { scrub, scrubString } from "@/lib/scrub";

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

/** Only error name and message, scrubbed: no payloads or user input (CLAUDE.md §6.9). */
function describeError(error: unknown): Record<string, string> {
  if (error instanceof Error) {
    return { errorName: error.name, errorMessage: scrubString(error.message) };
  }
  return { errorName: typeof error };
}

function write(level: Level, event: string, fields: Fields) {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...fields });
  // The only place where console output is allowed (eslint no-console).
  // eslint-disable-next-line no-console
  (level === "error" ? console.error : level === "warn" ? console.warn : console.info)(line);
}

/**
 * Structured logger: JSON lines for the platform logs, plus Sentry (errors as issues, the rest
 * as logs). Every field goes through the scrubber, and Sentry scrubs again before sending.
 */
export const logger = {
  info: (event: string, fields: Fields = {}) => {
    const safe = scrub(fields);
    write("info", event, safe);
    Sentry.logger.info(event, safe);
  },
  warn: (event: string, fields: Fields = {}) => {
    const safe = scrub(fields);
    write("warn", event, safe);
    Sentry.logger.warn(event, safe);
  },
  error: (event: string, error: unknown, fields: Fields = {}) => {
    const safe = scrub(fields);
    write("error", event, { ...safe, ...describeError(error) });
    Sentry.captureException(error, { tags: { event }, extra: safe });
  },
};
