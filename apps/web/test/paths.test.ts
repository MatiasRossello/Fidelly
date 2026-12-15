import { describe, expect, it } from "vitest";
import { safeNextPath, splitLocale, withLocale } from "../src/lib/paths";

describe("safeNextPath (open redirect protection)", () => {
  const fallback = "/panel";

  it.each([
    ["/panel/ajustes/cuenta", "/panel/ajustes/cuenta"],
    ["/en/panel?tab=2", "/en/panel?tab=2"],
    ["/panel/../admin", "/admin"],
  ])("keeps the local path %s", (raw, expected) => {
    expect(safeNextPath(raw, fallback)).toBe(expected);
  });

  it.each([
    "https://evil.example/panel",
    "//evil.example/panel",
    "/\\evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "/./\\/evil.example",
    "/%2e//evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "panel",
    "",
    `/${"a".repeat(600)}`,
  ])("rejects %s", (raw) => {
    expect(safeNextPath(raw, fallback)).toBe(fallback);
  });

  it("falls back on null and undefined", () => {
    expect(safeNextPath(null, fallback)).toBe(fallback);
    expect(safeNextPath(undefined, fallback)).toBe(fallback);
  });
});

describe("locale helpers", () => {
  it("adds the prefix only for English", () => {
    expect(withLocale("es", "/panel")).toBe("/panel");
    expect(withLocale("en", "/panel")).toBe("/en/panel");
    expect(withLocale("en", "/")).toBe("/en");
  });

  it("splits the locale out of a pathname", () => {
    expect(splitLocale("/en/panel")).toEqual({ locale: "en", path: "/panel" });
    expect(splitLocale("/en")).toEqual({ locale: "en", path: "/" });
    expect(splitLocale("/panel")).toEqual({ locale: "es", path: "/panel" });
    expect(splitLocale("/english")).toEqual({ locale: "es", path: "/english" });
  });
});
