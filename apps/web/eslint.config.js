import { fidellyConfig } from "@fidelly/config/eslint";
import nextVitals from "eslint-config-next/core-web-vitals";
import { defineConfig } from "eslint/config";

export default defineConfig(...nextVitals, fidellyConfig({ tsconfigRootDir: import.meta.dirname }));
