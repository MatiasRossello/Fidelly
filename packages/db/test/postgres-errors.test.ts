import { describe, expect, it } from "vitest";
import { postgresErrorCode } from "../src/postgres-errors";

function postgresError(code: string): Error {
  return Object.assign(new Error("duplicate key value"), { code });
}

describe("postgresErrorCode", () => {
  it("reads the SQLSTATE of a Postgres error", () => {
    expect(postgresErrorCode(postgresError("23505"))).toBe("23505");
  });

  it("reads the SQLSTATE wrapped by Drizzle in `cause`", () => {
    const wrapped = new Error("Failed query", { cause: postgresError("23505") });
    expect(postgresErrorCode(wrapped)).toBe("23505");
  });

  it("returns null for errors without a SQLSTATE", () => {
    expect(postgresErrorCode(new Error("network down"))).toBeNull();
    expect(postgresErrorCode("not an error")).toBeNull();
  });
});
