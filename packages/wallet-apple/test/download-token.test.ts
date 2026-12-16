import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { downloadToken, readDownloadToken } from "../src";

const secret = randomBytes(32).toString("hex");
const claims = { cardId: randomUUID(), businessId: randomUUID() };
const now = new Date("2026-12-15T15:00:00Z");
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

describe("Apple pass download link", () => {
  it("opens the card's pass for 10 minutes", () => {
    const token = downloadToken(secret, claims, now);
    expect(readDownloadToken(secret, token, later(9))).toEqual(claims);
    expect(readDownloadToken(secret, token, later(10))).toBeNull();
  });

  it("rejects another secret, a tampered body and garbage", () => {
    const token = downloadToken(secret, claims, now);
    expect(readDownloadToken(randomBytes(32).toString("hex"), token, now)).toBeNull();
    const [, signature] = token.split(".");
    const other = Buffer.from(
      JSON.stringify({ card: randomUUID(), business: claims.businessId, exp: later(10).getTime() }),
    ).toString("base64url");
    expect(readDownloadToken(secret, `${other}.${signature ?? ""}`, now)).toBeNull();
    for (const bad of ["", "a", "a.b", `${token}.x`]) {
      expect(readDownloadToken(secret, bad, now)).toBeNull();
    }
  });
});
