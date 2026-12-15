export interface FieldChange {
  readonly field: string;
  readonly before: string;
  readonly after: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function flatten(value: unknown, prefix: string, into: Map<string, string>) {
  if (isRecord(value)) {
    for (const [key, nested] of Object.entries(value)) {
      flatten(nested, prefix ? `${prefix}.${key}` : key, into);
    }
    return;
  }
  into.set(prefix, value === undefined || value === null ? "—" : JSON.stringify(value));
}

/** Fields that differ between two audit snapshots, as dotted paths ("address.city"). */
export function auditChanges(before: unknown, after: unknown): FieldChange[] {
  const old = new Map<string, string>();
  const next = new Map<string, string>();
  flatten(before, "", old);
  flatten(after, "", next);
  const fields = [...new Set([...old.keys(), ...next.keys()])].filter(Boolean).sort();
  return fields
    .map((field) => ({ field, before: old.get(field) ?? "—", after: next.get(field) ?? "—" }))
    .filter((change) => change.before !== change.after);
}
