import { execFileSync } from "node:child_process";
import { z } from "zod";
import type { TestProject } from "vitest/node";

const statusSchema = z.object({
  DB_URL: z.string().min(1),
  API_URL: z.url(),
  PUBLISHABLE_KEY: z.string().min(1),
  SECRET_KEY: z.string().min(1),
});

export type LocalSupabase = z.infer<typeof statusSchema>;

declare module "vitest" {
  export interface ProvidedContext {
    supabase: LocalSupabase;
  }
}

/** Reads the running local stack's URLs and keys from the Supabase CLI. */
export default function setup(project: TestProject): void {
  const output = execFileSync("supabase", ["status", "--output", "json"], {
    cwd: project.config.root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const json = output.slice(output.indexOf("{"), output.lastIndexOf("}") + 1);
  project.provide("supabase", statusSchema.parse(JSON.parse(json)));
}
