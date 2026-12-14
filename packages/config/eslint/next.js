import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Rules for Next.js apps: Next's own presets plus the project-wide rules. */
export const nextConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": "error",
    },
  },
  { ignores: ["**/.next/**", "**/.turbo/**", "**/node_modules/**", "next-env.d.ts"] },
];

export default nextConfig;
