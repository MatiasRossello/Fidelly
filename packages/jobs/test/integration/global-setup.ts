import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { TestProject } from "vitest/node";

const statusSchema = z.object({ API_URL: z.url(), SECRET_KEY: z.string().min(1) });

declare module "vitest" {
  export interface ProvidedContext {
    storage: z.infer<typeof statusSchema>;
  }
}

/** Reads the running local stack (its config lives in packages/db) from the Supabase CLI. */
export default function setup(project: TestProject): void {
  const output = execFileSync("supabase", ["status", "--output", "json"], {
    cwd: fileURLToPath(new URL("../../../db", import.meta.url)),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const json = output.slice(output.indexOf("{"), output.lastIndexOf("}") + 1);
  project.provide("storage", statusSchema.parse(JSON.parse(json)));
}
