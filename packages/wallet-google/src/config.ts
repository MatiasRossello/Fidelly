import "server-only";
import { z } from "zod";

/** The fields of a Google Cloud service account key the adapter needs. */
const serviceAccountKeySchema = z.object({
  client_email: z.email(),
  private_key: z.string().includes("PRIVATE KEY"),
});
export type ServiceAccountKey = z.infer<typeof serviceAccountKeySchema>;

export interface GoogleWalletConfig {
  /** Issuer ID from the Google Pay & Wallet Console. */
  readonly issuerId: string;
  readonly serviceAccount: ServiceAccountKey;
  /** Origins allowed to show the "Save to Google Wallet" link (JWT `origins`). */
  readonly origins: readonly string[];
}

/** Reads the service account key JSON stored base64-encoded in one environment variable. */
export function parseServiceAccountKey(base64: string): ServiceAccountKey {
  const json: unknown = JSON.parse(Buffer.from(base64, "base64").toString("utf8"));
  return serviceAccountKeySchema.parse(json);
}

export const issuerIdSchema = z.string().regex(/^\d{10,25}$/);
