import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Integration tests against the real local Supabase stack (Storage), as in packages/db. */
export default defineConfig({
  resolve: {
    alias: {
      "server-only": fileURLToPath(new URL("./test/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["test/integration/**/*.test.ts"],
    globalSetup: ["test/integration/global-setup.ts"],
    testTimeout: 30_000,
  },
});
