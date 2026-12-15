import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Integration tests against the real local Supabase stack (`supabase start`).
 * Connection details come from `supabase status`, never from hard-coded values.
 */
export default defineConfig({
  resolve: {
    alias: {
      // `server-only` throws outside a React Server environment; tests run in plain Node.
      "server-only": fileURLToPath(new URL("./test/integration/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["test/integration/**/*.test.ts"],
    globalSetup: ["test/integration/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
