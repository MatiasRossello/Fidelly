import { fidellyConfig } from "@fidelly/config/eslint";
import nextVitals from "eslint-config-next/core-web-vitals";
import { defineConfig } from "eslint/config";

/**
 * Server actions only through the single wrapper module (CLAUDE.md §6.1, ADR 0004):
 * - "use server" lives only in src/server/actions/**, and only at the top of the file;
 * - every export there is a constant built from publicAction / userAction / authedAction / adminAction;
 * - next-safe-action itself can only be imported by src/server/safe-action.ts.
 */
const useServerDirective = {
  selector: "ExpressionStatement[directive='use server']",
  message:
    "Server actions live in src/server/actions/** and use the wrappers of src/server/safe-action.ts.",
};
const inlineUseServer = {
  selector: ":function ExpressionStatement[directive='use server']",
  message: "No inline server actions: export them from src/server/actions/** through the wrappers.",
};
const actionExportRules = [
  {
    selector: "ExportNamedDeclaration > FunctionDeclaration",
    message:
      "Export actions as `const x = authedAction.metadata(...)...action(...)`, never as functions.",
  },
  {
    selector: "ExportDefaultDeclaration",
    message: "Export actions by name, built with the wrappers of src/server/safe-action.ts.",
  },
  {
    selector:
      "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[init.type!='CallExpression']",
    message:
      "Every export must be an action built with publicAction / userAction / authedAction / adminAction.",
  },
  {
    selector:
      "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > CallExpression[callee.property.name!='action']",
    message: "Every export must end with `.action(...)` on one of the wrappers.",
  },
];

/** Route handlers go through publicRoute (or Inngest serve, which verifies signatures). */
const routeHandlerRules = [
  {
    selector: "ExportNamedDeclaration > FunctionDeclaration",
    message: "Route handlers are `export const GET = publicRoute({...})`, never plain functions.",
  },
  {
    selector:
      "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[init.callee.name!=/^(publicRoute|serve)$/]",
    message: "Route handlers must be built with publicRoute (src/server/public-route.ts).",
  },
];

export default defineConfig(
  ...nextVitals,
  fidellyConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/actions/**"],
    rules: {
      "no-restricted-syntax": ["error", useServerDirective],
    },
  },
  {
    files: ["src/app/**/route.ts"],
    rules: {
      "no-restricted-syntax": ["error", useServerDirective, ...routeHandlerRules],
    },
  },
  {
    files: ["src/server/actions/**/*.ts"],
    rules: {
      "no-restricted-syntax": ["error", inlineUseServer, ...actionExportRules],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/safe-action.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next-safe-action",
              message:
                "Use publicAction / userAction / authedAction / adminAction from @/server/safe-action.",
            },
          ],
        },
      ],
    },
  },
);
