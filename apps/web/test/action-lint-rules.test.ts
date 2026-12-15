import { ESLint } from "eslint";
import { fileURLToPath } from "node:url";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

/** The single-wrapper rule for server actions (CLAUDE.md §6.1) is enforced by lint. */
const appDir = fileURLToPath(new URL("..", import.meta.url));
const eslint = new ESLint({ cwd: appDir, overrideConfig: tseslint.configs.disableTypeChecked });

async function messagesFor(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? [])
    .filter((message) =>
      ["no-restricted-syntax", "no-restricted-imports"].includes(message.ruleId ?? ""),
    )
    .map((message) => message.message);
}

// These lint real files with type information; slow under turbo's parallel load.
describe("server action lint rules", { timeout: 30_000 }, () => {
  it('rejects "use server" outside src/server/actions', async () => {
    const messages = await messagesFor(
      '"use server";\nexport const x = 1;\n',
      "src/app/[locale]/panel/rogue.ts",
    );
    expect(messages.join("\n")).toContain("src/server/actions");
  });

  it("rejects inline server actions in components", async () => {
    const code = `export function Page() {\n  async function save() {\n    "use server";\n  }\n  return save;\n}\n`;
    const messages = await messagesFor(code, "src/app/[locale]/panel/page.tsx");
    expect(messages.length).toBeGreaterThan(0);
  });

  it("rejects exported functions in action files", async () => {
    const code = `"use server";\nexport async function rename(name: string) {\n  return name;\n}\n`;
    const messages = await messagesFor(code, "src/server/actions/rogue.ts");
    expect(messages.join("\n")).toContain("never as functions");
  });

  it("rejects exports that are not built with .action()", async () => {
    const code = `"use server";\nconst raw = async () => 1;\nexport const rename = wrap(raw);\n`;
    const messages = await messagesFor(code, "src/server/actions/rogue.ts");
    expect(messages.join("\n")).toContain(".action(");
  });

  it("rejects importing next-safe-action outside safe-action.ts", async () => {
    const code = `import { createSafeActionClient } from "next-safe-action";\nexport const c = createSafeActionClient();\n`;
    const messages = await messagesFor(code, "src/server/rogue-client.ts");
    expect(messages.join("\n")).toContain("@/server/safe-action");
  });

  it("accepts an action built with the wrapper", async () => {
    const code = `"use server";\nimport { authedAction } from "@/server/safe-action";\nexport const rename = authedAction.metadata({ action: "business.rename" }).action(async () => 1);\n`;
    expect(await messagesFor(code, "src/server/actions/ok.ts")).toEqual([]);
  });
});

describe("route handler lint rules", { timeout: 30_000 }, () => {
  it("rejects plain function handlers", async () => {
    const code = `export async function GET() {\n  return new Response("ok");\n}\n`;
    const messages = await messagesFor(code, "src/app/api/rogue/route.ts");
    expect(messages.join("\n")).toContain("publicRoute");
  });

  it("rejects handlers not built with publicRoute", async () => {
    const code = `const handler = async () => new Response("ok");\nexport const GET = handler;\n`;
    const messages = await messagesFor(code, "src/app/api/rogue/route.ts");
    expect(messages.join("\n")).toContain("publicRoute");
  });

  it("accepts publicRoute", async () => {
    const code = `import { publicRoute } from "@/server/public-route";\nexport const GET = publicRoute({ name: "x.y", handler: async () => new Response("ok") });\n`;
    expect(await messagesFor(code, "src/app/api/ok/route.ts")).toEqual([]);
  });
});
