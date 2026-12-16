import "server-only";
import { PKPass } from "passkit-generator";
import { z } from "zod";
import type { PassFiles } from "./bundle";

/**
 * Pass Type ID certificate (CLAUDE.md §4.4, §6.7). Without it Apple Wallet stays behind the feature
 * flag: everything else is built and tested, only signing and APNs need these values.
 */
export const appleCertificatesSchema = z.object({
  wwdr: z.string().includes("BEGIN CERTIFICATE"),
  signerCert: z.string().includes("BEGIN CERTIFICATE"),
  signerKey: z.string().includes("PRIVATE KEY"),
  signerKeyPassphrase: z.string().min(1),
});
export type AppleCertificates = z.infer<typeof appleCertificatesSchema>;

/** Signs the pass: passkit-generator writes manifest.json and the PKCS #7 signature and zips it. */
export function signPass(files: PassFiles, certificates: AppleCertificates): Buffer {
  const buffers = Object.fromEntries(
    Object.entries(files)
      .filter(([name]) => name !== "manifest.json" && name !== "signature")
      .map(([name, bytes]) => [name, Buffer.from(bytes)]),
  );
  return new PKPass(buffers, certificates).getAsBuffer();
}
