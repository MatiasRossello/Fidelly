import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** Shared rules for every TypeScript package. */
export const baseConfig = tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": "error",
    },
  },
  { ignores: ["**/.next/**", "**/dist/**", "**/.turbo/**", "**/node_modules/**"] },
);

export default baseConfig;
