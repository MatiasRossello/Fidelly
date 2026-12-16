import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import boundaries from "eslint-plugin-boundaries";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

/**
 * Architecture boundaries (CLAUDE.md §4.2).
 * - domain: pure TypeScript; the only external import allowed is zod.
 * - adapters (db, wallet-*, geo, jobs) depend on domain, never on the app.
 * - the service_role client (@fidelly/db/admin) is only reachable from jobs
 *   and from the Apple web service routes.
 * Policies are evaluated in order and the last matching one wins.
 */
const elements = [
  { type: "domain", pattern: "packages/domain/src/**", partialMatch: false },
  { type: "db", pattern: "packages/db/**", partialMatch: false },
  { type: "wallet", pattern: "packages/wallet-*/**", partialMatch: false },
  { type: "geo", pattern: "packages/geo/**", partialMatch: false },
  { type: "jobs", pattern: "packages/jobs/**", partialMatch: false },
  { type: "ui", pattern: "packages/ui/**", partialMatch: false },
  { type: "config", pattern: "packages/config/**", partialMatch: false },
  {
    // Apple web service and the pass download after sign-up (CLAUDE.md §6.2).
    type: "web-apple-service",
    pattern: ["apps/web/src/app/v1/**", "apps/web/src/app/api/wallet/apple/**"],
    partialMatch: false,
  },
  { type: "web", pattern: "apps/web/**", partialMatch: false },
];

const adapters = ["db", "wallet", "geo", "jobs"];

export const boundariesConfig = {
  plugins: { boundaries },
  settings: {
    "boundaries/root-path": repoRoot,
    "boundaries/include": ["apps/**/*", "packages/**/*"],
    "boundaries/flag-as-external": {
      customSourcePatterns: ["@fidelly/**"],
    },
    "boundaries/elements": elements,
  },
  rules: {
    "boundaries/dependencies": [
      "error",
      {
        default: "allow",
        checkAllOrigins: true,
        policies: [
          {
            from: { element: { type: "domain" } },
            disallow: { to: { module: { origin: ["external", "core"] } } },
            message: "domain is pure TypeScript: it can only import zod (CLAUDE.md §4.2)",
          },
          {
            from: { element: { type: "domain" } },
            allow: { to: { module: { origin: "external", source: "zod" } } },
          },
          {
            // `source` is the package name; sub-paths live in `internalPath`.
            from: { element: { type: [...adapters, "ui", "config", "domain"] } },
            disallow: { to: { module: { source: "@fidelly/web" } } },
            message: "Packages never depend on the app (CLAUDE.md §4.2)",
          },
          {
            from: { element: { type: "ui" } },
            disallow: {
              to: {
                module: {
                  source: ["@fidelly/db", "@fidelly/jobs", "@fidelly/wallet-*", "@fidelly/geo"],
                },
              },
            },
            message: "ui contains presentation only: no server adapters",
          },
          {
            from: { element: { type: ["domain", "db", "wallet", "geo", "ui", "web"] } },
            disallow: {
              to: { module: { source: "@fidelly/db", internalPath: ["admin", "admin/**"] } },
            },
            message:
              "The service_role client is only for background jobs and the Apple web service (CLAUDE.md §6.2)",
          },
        ],
      },
    ],
  },
};
