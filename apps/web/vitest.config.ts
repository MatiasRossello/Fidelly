import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Unit tests. Browser tests (e2e/) run with Playwright. */
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: fileURLToPath(new URL("./src/", import.meta.url)) },
      // `server-only` throws outside a React Server environment; tests run in plain Node.
      {
        find: "server-only",
        replacement: fileURLToPath(new URL("./test/support/server-only.ts", import.meta.url)),
      },
    ],
  },
  test: {
    include: ["test/**/*.test.ts", "src/**/*.test.ts"],
  },
});
