import "server-only";
import { createSign } from "node:crypto";
import type { GoogleWalletConfig } from "./config";
import type { LoyaltyClass, LoyaltyObject } from "./payloads";

const base64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

/**
 * "Save to Google Wallet" link: a JWT signed with the service account key (RS256). The class and
 * object travel inside it, so Google creates them on save if the sync job has not yet.
 * Built locally: the customer never waits for Google (CLAUDE.md §4.3).
 */
export function saveToWalletUrl(
  config: GoogleWalletConfig,
  passes: { readonly loyaltyClass: LoyaltyClass; readonly loyaltyObject: LoyaltyObject },
  now: Date,
): string {
  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: config.serviceAccount.client_email,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(now.getTime() / 1000),
    origins: config.origins,
    payload: { loyaltyClasses: [passes.loyaltyClass], loyaltyObjects: [passes.loyaltyObject] },
  };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(config.serviceAccount.private_key);
  return `https://pay.google.com/gp/v/save/${unsigned}.${base64url(signature)}`;
}
