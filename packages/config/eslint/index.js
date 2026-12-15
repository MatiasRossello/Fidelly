import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import { boundariesConfig } from "./boundaries.js";

/**
 * Shared flat config for every workspace.
 * @param {{ tsconfigRootDir: string }} options
 */
export function fidellyConfig({ tsconfigRootDir }) {
  return defineConfig(
    {
      ignores: [
        "**/node_modules/**",
        "**/.next/**",
        "**/public/vendor/**",
        "**/.turbo/**",
        "**/dist/**",
        "**/coverage/**",
        "**/next-env.d.ts",
        "**/supabase/.temp/**",
        "**/playwright-report/**",
        "**/test-results/**",
      ],
    },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
        "no-console": "error",
      },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      extends: [tseslint.configs.disableTypeChecked],
    },
    boundariesConfig,
  );
}
