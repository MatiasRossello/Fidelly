import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";
import { permissionsPolicy, scannerPathPatterns, securityHeaders } from "./src/security/headers";
// Validates every environment variable when the build starts (CLAUDE.md §6.1).
import "./src/env";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: [
    "@fidelly/ui",
    "@fidelly/domain",
    "@fidelly/db",
    "@fidelly/jobs",
    "@fidelly/geo",
  ],
  experimental: {
    // Logos and card images are PNG up to 1 MB (packages/domain/src/shared/image.ts) plus the
    // multipart overhead. Larger bodies are rejected before reaching the action.
    serverActions: { bodySizeLimit: "1100kb" },
  },
  poweredByHeader: false,
  reactStrictMode: true,
  headers() {
    return Promise.resolve([
      { source: "/:path*", headers: securityHeaders },
      // Later entries override earlier ones for the same header key.
      ...scannerPathPatterns.map((source) => ({
        source,
        headers: [{ key: "Permissions-Policy", value: permissionsPolicy({ camera: true }) }],
      })),
    ]);
  },
};

/**
 * Sentry build step: source maps are uploaded (then deleted from the output) only when
 * SENTRY_AUTH_TOKEN exists, i.e. in Vercel. No tunnel route: the CSP allows the DSN origin.
 */
const authToken = process.env.SENTRY_AUTH_TOKEN;

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: { upload: Boolean(authToken), delete: true },
});
