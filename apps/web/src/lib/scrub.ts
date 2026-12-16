/**
 * Personal-data scrubber shared by the logger and every Sentry runtime (CLAUDE.md §6.9).
 * Pure and isomorphic: no server or browser APIs. It errs on the side of redacting.
 */
export const REDACTED = "[redacted]";

/** Keys whose values are personal data or secrets, whatever their content. */
const SENSITIVE_KEY =
  /(e-?mail|^name$|first_?name|last_?name|full_?name|surname|apellido|nombre|birth|nacimiento|dob|phone|telefono|address|direccion|password|passwd|secret|token|authorization|cookie|session|api_?key|ip_?address|^ip$|totp|otp|code_verifier)/i;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/** JWTs (sessions, Google save links) and long bearer-like tokens. */
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const BEARER = /\b(bearer|applepass)\s+[\w.~+/=-]+/gi;
/** Sensitive query parameters inside URLs. */
const QUERY_SECRET =
  /((?:^|[?&#])(?:token|token_hash|code|access_token|refresh_token|email|next)=)[^&#\s]*/gi;

/** Calendar dates alone (a birth date in an error message); timestamps (with T) stay. */
const DATE_ONLY = /\b\d{4}-\d{2}-\d{2}\b(?!T)/g;

const MAX_DEPTH = 8;

export function scrubString(value: string): string {
  return value
    .replace(EMAIL, REDACTED)
    .replace(JWT, REDACTED)
    .replace(BEARER, `$1 ${REDACTED}`)
    .replace(QUERY_SECRET, `$1${REDACTED}`)
    .replace(DATE_ONLY, REDACTED);
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(key);
}

/** Deep copy with sensitive keys redacted and personal data removed from every string. */
export function scrub<T>(value: T, depth = 0): T {
  if (typeof value === "string") return scrubString(value) as T;
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return REDACTED as T;
  if (Array.isArray(value)) return value.map((item: unknown) => scrub(item, depth + 1)) as T;
  if (value instanceof Date) return value;

  const result: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    result[key] = isSensitiveKey(key) ? REDACTED : scrub(inner, depth + 1);
  }
  return result as T;
}
