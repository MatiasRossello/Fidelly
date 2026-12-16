import { describe, expect, it } from "vitest";
import { originFrom } from "@/server/request-context";

const headers = (values: Record<string, string>) => new Headers(values);

describe("originFrom (Google sign-in returns to the domain the visitor is on)", () => {
  it("uses the forwarded host on Vercel, over https", () => {
    expect(
      originFrom(headers({ host: "internal", "x-forwarded-host": "fidelly-fidelly.vercel.app" })),
    ).toBe("https://fidelly-fidelly.vercel.app");
    expect(originFrom(headers({ host: "Fidelly.com.ar" }))).toBe("https://fidelly.com.ar");
  });

  it("keeps http for localhost unless the proxy says https", () => {
    expect(originFrom(headers({ host: "localhost:3000" }))).toBe("http://localhost:3000");
    expect(originFrom(headers({ host: "localhost:3000", "x-forwarded-proto": "https" }))).toBe(
      "https://localhost:3000",
    );
  });

  it("refuses a missing or malformed host", () => {
    expect(originFrom(headers({}))).toBeNull();
    expect(originFrom(headers({ host: "evil.com/@fidelly.com.ar" }))).toBeNull();
    expect(originFrom(headers({ host: "a b" }))).toBeNull();
  });
});
