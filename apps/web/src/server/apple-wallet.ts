import "server-only";
import {
  appleCertificatesSchema,
  type ApnsConfig,
  type AppleCertificates,
  type AppleWalletConfig,
} from "@fidelly/wallet-apple";
import { env } from "@/env";

const pem = (base64: string | undefined) =>
  base64 === undefined ? undefined : Buffer.from(base64, "base64").toString("utf8");

/** The Pass Type ID certificate, or null while it does not exist: the feature flag (§4.4). */
function certificates(): AppleCertificates | null {
  const parsed = appleCertificatesSchema.safeParse({
    wwdr: pem(env.APPLE_WWDR_CERT_BASE64),
    signerCert: pem(env.APPLE_SIGNER_CERT_BASE64),
    signerKey: pem(env.APPLE_SIGNER_KEY_BASE64),
    signerKeyPassphrase: env.APPLE_SIGNER_KEY_PASSPHRASE,
  });
  return parsed.success ? parsed.data : null;
}

/** Apple Wallet settings; null when the pass type is not configured at all. */
export function appleWalletConfig(): AppleWalletConfig | null {
  const passTypeIdentifier = env.APPLE_PASS_TYPE_IDENTIFIER;
  const teamIdentifier = env.APPLE_TEAM_IDENTIFIER;
  const authSecret = env.APPLE_PASS_AUTH_SECRET;
  if (!passTypeIdentifier || !teamIdentifier || !authSecret) return null;
  return {
    passTypeIdentifier,
    teamIdentifier,
    authSecret,
    webServiceURL: new URL(env.NEXT_PUBLIC_APP_URL).origin,
    certificates: certificates(),
  };
}

/** "Agregar a Apple Wallet" or "Apple Wallet disponible pronto" (CLAUDE.md §2.7). */
export function appleWalletAvailable(): boolean {
  return appleWalletConfig()?.certificates != null;
}

/** APNs settings for the jobs: only with the certificate (pass update pushes, §4.4). */
export function apnsConfig(): ApnsConfig | null {
  const config = appleWalletConfig();
  if (config?.certificates == null) return null;
  return { certificates: config.certificates, passTypeIdentifier: config.passTypeIdentifier };
}
