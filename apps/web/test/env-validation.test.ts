import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const appDir = fileURLToPath(new URL("..", import.meta.url));
const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));

/** Runs the real `next build` with one variable blanked out (FASES.md, Fase 0, criterion 3). */
function buildWithout(variable: string) {
  return spawnSync(process.execPath, [nextBin, "build"], {
    cwd: appDir,
    // Variables already in the environment win over .env files, so "" removes it.
    env: { ...process.env, [variable]: "", NEXT_TELEMETRY_DISABLED: "1" },
    encoding: "utf8",
    timeout: 120_000,
  });
}

describe("environment validation", () => {
  it.each(["DATABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "UPSTASH_REDIS_REST_TOKEN"])(
    "next build fails when %s is missing",
    (variable) => {
      const result = buildWithout(variable);
      expect(result.status).not.toBe(0);
      expect(`${result.stdout}${result.stderr}`).toContain("Invalid environment variables");
      expect(`${result.stdout}${result.stderr}`).toContain(variable);
    },
    150_000,
  );
});
