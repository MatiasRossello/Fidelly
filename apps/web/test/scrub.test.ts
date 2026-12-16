import { describe, expect, it } from "vitest";
import { REDACTED, scrub, scrubString } from "../src/lib/scrub";

describe("scrub", () => {
  it("redacts personal data by key, at any depth", () => {
    const input = {
      action: "customer.create",
      customer: {
        firstName: "Ana",
        last_name: "Pérez",
        email: "ana@example.com",
        birthDate: "1990-02-28",
        phone: "+54 11 5555-5555",
      },
      headers: { authorization: "Bearer abc", cookie: "sb=1", "user-agent": "Chrome" },
      password: "x",
    };
    expect(scrub(input)).toEqual({
      action: "customer.create",
      customer: {
        firstName: REDACTED,
        last_name: REDACTED,
        email: REDACTED,
        birthDate: REDACTED,
        phone: REDACTED,
      },
      headers: { authorization: REDACTED, cookie: REDACTED, "user-agent": "Chrome" },
      password: REDACTED,
    });
  });

  it("removes emails, JWTs and tokens inside free text", () => {
    const text =
      "User juan.perez+1@mail.com failed with eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl and Bearer abc.def";
    const result = scrubString(text);
    expect(result).not.toContain("juan.perez");
    expect(result).not.toContain("eyJ");
    expect(result).not.toContain("abc.def");
    expect(result).toContain("failed with");
  });

  it("removes calendar dates (birth dates) but keeps timestamps", () => {
    const result = scrubString("born 1990-05-20 at 2026-12-15T16:00:00Z");
    expect(result).not.toContain("1990-05-20");
    expect(result).toContain("2026-12-15T16:00:00Z");
  });

  it("redacts secrets in URL query strings and keeps the rest", () => {
    const url = "https://app.test/auth/confirm?token_hash=abc123&type=email&next=%2Fpanel";
    expect(scrubString(url)).toBe(
      `https://app.test/auth/confirm?token_hash=${REDACTED}&type=email&next=${REDACTED}`,
    );
  });

  it("does not mutate the input and keeps non-personal values", () => {
    const input = { count: 3, ok: true, list: ["a", { token: "t" }], none: null };
    const copy = structuredClone(input);
    expect(scrub(input)).toEqual({
      count: 3,
      ok: true,
      list: ["a", { token: REDACTED }],
      none: null,
    });
    expect(input).toEqual(copy);
  });

  it("stops at a maximum depth", () => {
    let deep: Record<string, unknown> = { leaf: "ana@example.com" };
    for (let i = 0; i < 20; i += 1) deep = { next: deep };
    expect(JSON.stringify(scrub(deep))).not.toContain("ana@example.com");
  });
});
