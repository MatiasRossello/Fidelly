import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const TEST_PASS_TYPE = "pass.ar.fidelly.e2e";

/**
 * Apple Wallet settings for e2e without an Apple Developer account: a self-signed certificate made
 * with openssl stands in for the Pass Type ID one, so the web service and signing run for real.
 */
export function testAppleWalletEnv(): Record<string, string> {
  const directory = mkdtempSync(join(tmpdir(), "fidelly-e2e-pass-"));
  try {
    const key = join(directory, "key.pem");
    const cert = join(directory, "cert.pem");
    const passphrase = randomBytes(12).toString("hex");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-passout",
        `pass:${passphrase}`,
        "-keyout",
        key,
        "-out",
        cert,
        "-days",
        "2",
        "-subj",
        "/CN=Fidelly e2e Pass",
      ],
      { stdio: "ignore" },
    );
    const certBase64 = readFileSync(cert).toString("base64");
    return {
      APPLE_PASS_TYPE_IDENTIFIER: TEST_PASS_TYPE,
      APPLE_TEAM_IDENTIFIER: "E2ETEAM001",
      APPLE_PASS_AUTH_SECRET: randomBytes(32).toString("base64url"),
      APPLE_WWDR_CERT_BASE64: certBase64,
      APPLE_SIGNER_CERT_BASE64: certBase64,
      APPLE_SIGNER_KEY_BASE64: readFileSync(key).toString("base64"),
      APPLE_SIGNER_KEY_PASSPHRASE: passphrase,
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
