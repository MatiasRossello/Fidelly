import type { z } from "zod";

/** Field path → first issue message (`invalid_range`, `too_small`…), for client validation. */
export function issuesByPath(error: z.ZodError): Map<string, string> {
  const issues = new Map<string, string>();
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".");
    if (!issues.has(key)) issues.set(key, issue.message);
  }
  return issues;
}

/** True when any issue sits at `prefix` or below it. */
export function hasIssueUnder(issues: Map<string, string>, prefix: string): boolean {
  for (const key of issues.keys()) {
    if (key === prefix || key.startsWith(`${prefix}.`)) return true;
  }
  return false;
}
