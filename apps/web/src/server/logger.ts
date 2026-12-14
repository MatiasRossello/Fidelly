import "server-only";

type Level = "info" | "warn" | "error";

/** Only error name and message: no payloads, emails or user input (CLAUDE.md §6.9). */
function describeError(error: unknown): Record<string, string> {
  if (error instanceof Error) return { errorName: error.name, errorMessage: error.message };
  return { errorName: typeof error };
}

function write(level: Level, event: string, fields: Record<string, unknown>) {
  const line = JSON.stringify({ level, event, time: new Date().toISOString(), ...fields });
  // The only place where console output is allowed (eslint no-console).
  // eslint-disable-next-line no-console
  (level === "error" ? console.error : level === "warn" ? console.warn : console.info)(line);
}

/**
 * Minimal structured logger. Fields must never carry personal data; the Sentry integration
 * and its scrubber arrive in task 11.
 */
export const logger = {
  info: (event: string, fields: Record<string, unknown> = {}) => {
    write("info", event, fields);
  },
  warn: (event: string, fields: Record<string, unknown> = {}) => {
    write("warn", event, fields);
  },
  error: (event: string, error: unknown, fields: Record<string, unknown> = {}) => {
    write("error", event, { ...fields, ...describeError(error) });
  },
};
