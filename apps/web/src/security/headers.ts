/**
 * Static security headers for every response (CLAUDE.md §6.6). The CSP is per request
 * (needs a nonce) and lives in src/proxy.ts.
 */
const restrictedFeatures = [
  "accelerometer=()",
  "autoplay=()",
  "browsing-topics=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "payment=()",
  "usb=()",
];

export function permissionsPolicy({ camera }: { camera: boolean }): string {
  return [`camera=${camera ? "(self)" : "()"}`, ...restrictedFeatures].join(", ");
}

/** Pages where the camera is allowed: only the scanner (FASES.md, Fase 3). */
export const scannerPathPatterns = ["/panel/escaner", "/:locale(en)/panel/escaner"];

export const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: permissionsPolicy({ camera: false }) },
];
