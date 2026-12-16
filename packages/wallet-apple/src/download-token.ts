import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const TTL_MS = 10 * 60 * 1000;

const claimsSchema = z.object({ card: z.uuid(), business: z.uuid(), exp: z.number().int() });
export type DownloadClaims = { readonly cardId: string; readonly businessId: string };

const sign = (secret: string, body: string) =>
  createHmac("sha256", secret).update(`apple-download:${body}`).digest("base64url");

/**
 * Short-lived link to download a card's pass right after sign-up (10 minutes). The public token
 * of the card never grants the pass: this signed link does, and only once it is shown.
 */
export function downloadToken(secret: string, claims: DownloadClaims, now: Date): string {
  const body = Buffer.from(
    JSON.stringify({
      card: claims.cardId,
      business: claims.businessId,
      exp: now.getTime() + TTL_MS,
    }),
  ).toString("base64url");
  return `${body}.${sign(secret, body)}`;
}

/** The card of a valid, unexpired token; null otherwise (forged, expired, malformed). */
export function readDownloadToken(secret: string, token: string, now: Date): DownloadClaims | null {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(secret, body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const claims = claimsSchema.safeParse(raw);
  if (!claims.success || claims.data.exp <= now.getTime()) return null;
  return { cardId: claims.data.card, businessId: claims.data.business };
}
