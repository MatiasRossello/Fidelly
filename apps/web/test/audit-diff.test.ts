import { describe, expect, it } from "vitest";
import { auditChanges } from "../src/lib/audit-diff";

describe("auditChanges", () => {
  it("lists only changed fields, flattened", () => {
    expect(
      auditChanges(
        { name: "A", address: { city: "Rosario", number: "10" } },
        { name: "A", address: { city: "Córdoba", number: "10" } },
      ),
    ).toEqual([{ field: "address.city", before: '"Rosario"', after: '"Córdoba"' }]);
  });

  it("treats a missing side as empty (creation and archive)", () => {
    expect(auditChanges(null, { name: "A" })).toEqual([
      { field: "name", before: "—", after: '"A"' },
    ]);
  });
});
