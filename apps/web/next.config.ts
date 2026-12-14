import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { permissionsPolicy, scannerPathPatterns, securityHeaders } from "./src/security/headers";
// Validates every environment variable when the build starts (CLAUDE.md §6.1).
import "./src/env";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@fidelly/ui", "@fidelly/domain", "@fidelly/db", "@fidelly/jobs"],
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

export default withNextIntl(nextConfig);
