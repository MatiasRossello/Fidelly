import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import es from "../messages/es.json";

const actionsDir = path.join(import.meta.dirname, "../src/server/actions");

/** Action names of every audited server action (`metadata({ action, audit })`). */
function auditedActions(): string[] {
  const names = new Set<string>();
  for (const file of readdirSync(actionsDir)) {
    const source = readFileSync(path.join(actionsDir, file), "utf8");
    for (const match of source.matchAll(/action: "([a-z-]+\.[a-z-]+)", audit:/g)) {
      if (match[1]) names.add(match[1]);
    }
  }
  return [...names];
}

function label(messages: typeof es, action: string): unknown {
  const [entity = "", name = ""] = action.split(".");
  const byEntity = (messages.activity.actions as Record<string, Record<string, string>>)[entity];
  return byEntity?.[name];
}

describe("activity log labels", () => {
  it("finds the audited actions", () => {
    expect(auditedActions()).toContain("program.activate");
  });

  it.each([
    ["es", es],
    ["en", en],
  ] as const)("every audited action has a %s label", (_, messages) => {
    const missing = auditedActions().filter(
      (action) => typeof label(messages, action) !== "string",
    );
    expect(missing).toEqual([]);
  });
});
