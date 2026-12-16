export interface CspOptions {
  readonly nonce: string;
  readonly isDevelopment: boolean;
  /** Only when the app is served over HTTPS; on plain-HTTP local builds it would break loading. */
  readonly upgradeInsecureRequests: boolean;
  /** Extra origins the browser talks to (Supabase Auth, Sentry ingest). */
  readonly connectSources: readonly string[];
  /** Origins a form submission may redirect to (OAuth providers via Supabase Auth). */
  readonly formActionSources: readonly string[];
  /** Extra image origins (Supabase Storage brand images, map tiles). */
  readonly imageSources?: readonly string[];
  /** Origins the page may frame (Cloudflare Turnstile widget). */
  readonly frameSources?: readonly string[];
}

/**
 * Strict Content-Security-Policy with a per-request nonce (CLAUDE.md §6.6).
 * No 'unsafe-inline'; 'unsafe-eval' only in development, where React needs it for debugging.
 */
export function buildContentSecurityPolicy(options: CspOptions): string {
  const { nonce, isDevelopment } = options;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDevelopment ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", `'nonce-${nonce}'`],
    "img-src": ["'self'", "blob:", "data:", ...(options.imageSources ?? [])],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...options.connectSources],
    "form-action": ["'self'", ...options.formActionSources],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
    "frame-src": options.frameSources?.length ? [...options.frameSources] : ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (options.upgradeInsecureRequests) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

/** 128 random bits, base64-encoded. */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
