import { defineConfig } from "vitest/config";

/** Unit tests only. Tests that need the local Supabase stack run with `test:rls`. */
export default defineConfig({
  test: {
    exclude: ["test/integration/**", "**/node_modules/**"],
    passWithNoTests: true,
  },
});
