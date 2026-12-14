/** SQLSTATE of a Postgres error, also when Drizzle wraps it (DrizzleQueryError.cause). */
export function postgresErrorCode(error: unknown): string | null {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current instanceof Error; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string") return code;
    current = current.cause;
  }
  return null;
}

export const UNIQUE_VIOLATION = "23505";
