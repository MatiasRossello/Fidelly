import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

// Fixtures are virtual files, so type-aware parsing is turned off: the boundaries rule does not need types.
const eslint = new ESLint({ cwd: repoRoot, overrideConfig: tseslint.configs.disableTypeChecked });

async function boundaryErrors(code: string, relativePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(repoRoot, relativePath) });
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === "boundaries/dependencies")
    .map((message) => message.message);
}

// Each case lints real files with type information; under turbo's parallel load that can
// take more than the default 5 s.
describe("architecture boundaries (CLAUDE.md §4.2)", { timeout: 30_000 }, () => {
  it("rejects a Next.js import inside domain", async () => {
    const errors = await boundaryErrors(
      'import { NextResponse } from "next/server";\nexport const response = NextResponse;\n',
      "packages/domain/src/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it.each([
    "@supabase/supabase-js",
    "drizzle-orm",
    "inngest",
    "react",
    "node:crypto",
    "@fidelly/db",
  ])("rejects %s inside domain", async (source) => {
    const errors = await boundaryErrors(
      `import * as forbidden from "${source}";\nexport const value = forbidden;\n`,
      "packages/domain/src/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it("allows zod inside domain", async () => {
    const errors = await boundaryErrors(
      'import { z } from "zod";\nexport const schema = z.string();\n',
      "packages/domain/src/allowed.ts",
    );
    expect(errors).toHaveLength(0);
  });

  it("rejects a sub-path import of another package inside domain", async () => {
    const errors = await boundaryErrors(
      'import * as forbidden from "@fidelly/db/schema";\nexport const value = forbidden;\n',
      "packages/domain/src/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it("rejects ui importing a server adapter", async () => {
    const errors = await boundaryErrors(
      'import * as forbidden from "@fidelly/db";\nexport const value = forbidden;\n',
      "packages/ui/src/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it("allows the app to use the regular db client", async () => {
    const errors = await boundaryErrors(
      'import * as db from "@fidelly/db";\nexport const value = db;\n',
      "apps/web/src/app/allowed.ts",
    );
    expect(errors).toHaveLength(0);
  });

  it("rejects an adapter importing the app", async () => {
    const errors = await boundaryErrors(
      'import * as web from "@fidelly/web";\nexport const value = web;\n',
      "packages/db/src/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it("rejects the service_role client from panel code", async () => {
    const errors = await boundaryErrors(
      'import * as admin from "@fidelly/db/admin";\nexport const value = admin;\n',
      "apps/web/src/app/forbidden.ts",
    );
    expect(errors).toHaveLength(1);
  });

  it("allows the service_role client from background jobs", async () => {
    const errors = await boundaryErrors(
      'import * as admin from "@fidelly/db/admin";\nexport const value = admin;\n',
      "packages/jobs/src/allowed.ts",
    );
    expect(errors).toHaveLength(0);
  });
});
