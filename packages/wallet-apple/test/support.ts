import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  programDetailsSchema,
  programIdSchema,
  publicTokenSchema,
  type PassView,
} from "@fidelly/domain";
import type { AppleCertificates } from "../src";

export function aView(overrides: Partial<PassView> = {}): PassView {
  return {
    card: {
      id: cardIdSchema.parse(randomUUID()),
      publicToken: publicTokenSchema.parse("b".repeat(43)),
      stamps: 7,
      cycle: 1,
      status: "in_progress",
    },
    logoPath: null,
    holderName: "Ana Pérez",
    businessName: "Café La Esquina",
    program: {
      ...programDetailsSchema.parse({
        name: "Diez cafés",
        stampsRequired: 10,
        rewardDescription: "Un café gratis",
        design: {
          backgroundColor: "#603BC2",
          foregroundColor: "#FFFFFF",
          labelColor: "#FFE08A",
          stampIcon: "coffee",
        },
        proximity: { enabled: true, text: "¡Pasá por tu café!" },
        birthday: { enabled: false, text: "", validDays: 7 },
        minMinutesBetweenStamps: 10,
        terms: "Válido en la sucursal.",
      }),
      id: programIdSchema.parse(randomUUID()),
      businessId: businessIdSchema.parse(randomUUID()),
      branchId: branchIdSchema.parse(randomUUID()),
      status: "active",
      images: { logoPath: null, coverPath: null },
      createdAt: new Date(),
      activatedAt: new Date(),
      archivedAt: null,
    },
    branch: {
      name: "Centro",
      address: {
        street: "Corrientes",
        number: "1234",
        city: "CABA",
        province: "caba",
        postalCode: "C1043AAZ",
        country: "AR",
      },
      location: { latitude: -34.6037, longitude: -58.3816, confirmedAt: new Date() },
    },
    birthdayBenefit: null,
    message: null,
    images: {
      logoUrl: "https://assets.fidelly.test/logo.png",
      progressUrl: "https://x.test/s.png",
    },
    ...overrides,
  };
}

/**
 * A self-signed stand-in for the Pass Type ID certificate and Apple's WWDR intermediate, made
 * with openssl, so the signing path runs for real without an Apple Developer account.
 */
export function selfSignedCertificates(): AppleCertificates {
  const directory = mkdtempSync(join(tmpdir(), "fidelly-pass-"));
  try {
    const key = join(directory, "key.pem");
    const cert = join(directory, "cert.pem");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-passout",
        "pass:fidelly-test",
        "-keyout",
        key,
        "-out",
        cert,
        "-days",
        "1",
        "-subj",
        "/CN=Fidelly Test Pass",
      ],
      { stdio: "ignore" },
    );
    const pem = readFileSync(cert, "utf8");
    return {
      wwdr: pem,
      signerCert: pem,
      signerKey: readFileSync(key, "utf8"),
      signerKeyPassphrase: "fidelly-test",
    };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
