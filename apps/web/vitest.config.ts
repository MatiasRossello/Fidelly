import { defineConfig } from "vitest/config";

/** Unit tests. Browser tests (e2e/) run with Playwright. */
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts", "src/**/*.test.ts"],
  },
});
