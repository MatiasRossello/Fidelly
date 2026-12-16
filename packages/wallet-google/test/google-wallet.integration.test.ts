import { randomUUID } from "node:crypto";
import {
  branchIdSchema,
  businessIdSchema,
  cardIdSchema,
  programDetailsSchema,
  programIdSchema,
  publicTokenSchema,
  type PassView,
} from "@fidelly/domain";
import { describe, expect, it } from "vitest";
import {
  classIdOf,
  GoogleWalletPublisher,
  issuerIdSchema,
  objectIdOf,
  parseServiceAccountKey,
} from "../src";

/*
 * Real Google Wallet API, against the issuer in demo mode (FASES.md, Fase 2). Needs
 * GOOGLE_WALLET_ISSUER_ID and GOOGLE_WALLET_SERVICE_ACCOUNT_KEY. Until they are loaded as GitHub
 * secrets, CI skips it with a visible warning (docs/ESTADO.md, Fase 2 pending items).
 */
const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID;
const key = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_KEY;
const configured = Boolean(issuerId && key);

if (process.env.CI && !configured) {
  process.stdout.write(
    "::warning::Google Wallet integration test skipped: GOOGLE_WALLET_* secrets are not set\n",
  );
}

// A public HTTPS image Google can fetch; the app uses Fidelly's own Storage URLs.
const IMAGE = "https://www.gstatic.com/images/branding/product/2x/wallet_96dp.png";

describe.skipIf(!configured)("Google Wallet API (demo issuer)", () => {
  const publisher = configured
    ? new GoogleWalletPublisher({
        issuerId: issuerIdSchema.parse(issuerId),
        serviceAccount: parseServiceAccountKey(key ?? ""),
        origins: ["http://localhost:3000"],
      })
    : null;

  const view: PassView = {
    card: {
      id: cardIdSchema.parse(randomUUID()),
      publicToken: publicTokenSchema.parse(randomUUID().replaceAll("-", "").padEnd(43, "x")),
      stamps: 3,
      cycle: 1,
      status: "in_progress",
    },
    logoPath: null,
    holderName: "Prueba Integración",
    businessName: "Fidelly Test",
    program: {
      ...programDetailsSchema.parse({
        name: "Programa de prueba",
        stampsRequired: 10,
        rewardDescription: "Un café gratis",
        design: {
          backgroundColor: "#603BC2",
          foregroundColor: "#FFFFFF",
          labelColor: "#FFE08A",
          stampIcon: "coffee",
        },
        proximity: { enabled: false, text: "" },
        birthday: { enabled: false, text: "", validDays: 7 },
        minMinutesBetweenStamps: 10,
        terms: "Prueba automática.",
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
      location: null,
    },
    birthdayBenefit: null,
    message: null,
    images: { logoUrl: IMAGE, progressUrl: IMAGE },
  };

  it(
    "creates the class and the object, and publishing again updates them",
    { timeout: 60_000 },
    async () => {
      if (!publisher || !issuerId) throw new Error("not configured");
      expect(await publisher.publish(view)).toEqual({ ok: true, value: undefined });

      const updated = { ...view, card: { ...view.card, stamps: 4 } };
      expect(await publisher.publish(updated)).toEqual({ ok: true, value: undefined });

      const object = await publisher.read("loyaltyObject", objectIdOf(issuerId, view.card.id));
      expect(object).toMatchObject({
        classId: classIdOf(issuerId, view.program.id),
        loyaltyPoints: { balance: { string: "4/10" } },
        barcode: { value: view.card.publicToken },
      });
    },
  );
});
