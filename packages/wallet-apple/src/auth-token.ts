import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Authentication token of an Apple pass (CLAUDE.md §4.4): HMAC of the serial number with a server
 * secret, so a pass can be rebuilt without storing the token. Only its SHA-256 hash is stored.
 * 43 characters (base64url of 32 bytes); Apple asks for 16 or more.
 */
export function passAuthToken(secret: string, serialNumber: string): string {
  return createHmac("sha256", secret).update(`apple-pass-auth:${serialNumber}`).digest("base64url");
}

export function hashAuthToken(token: string): Uint8Array {
  return createHash("sha256").update(token).digest();
}

/** Compares the presented token against the stored hash in constant time. */
export function authTokenMatches(presented: string, storedHash: Uint8Array): boolean {
  const hash = hashAuthToken(presented);
  return storedHash.byteLength === hash.byteLength && timingSafeEqual(hash, storedHash);
}

/** Reads `Authorization: ApplePass <token>`; anything else is null. */
export function applePassToken(header: string | null): string | null {
  const match = /^ApplePass ([A-Za-z0-9_-]{16,128})$/.exec(header ?? "");
  return match?.[1] ?? null;
}
