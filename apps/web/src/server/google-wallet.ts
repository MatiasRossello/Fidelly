import "server-only";
import { parseServiceAccountKey, type GoogleWalletConfig } from "@fidelly/wallet-google";
import { env } from "@/env";

/** Google Wallet issuer and service account; null while they are not configured. */
export function googleWalletConfig(): GoogleWalletConfig | null {
  const issuerId = env.GOOGLE_WALLET_ISSUER_ID;
  const key = env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY;
  if (!issuerId || !key) return null;
  return {
    issuerId,
    serviceAccount: parseServiceAccountKey(key),
    origins: [new URL(env.NEXT_PUBLIC_APP_URL).origin],
  };
}
