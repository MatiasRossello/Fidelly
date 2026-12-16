import "server-only";
import {
  passLogoPath,
  type Card,
  type Customer,
  type PassContent,
  type SignupBranch,
} from "@fidelly/domain";
import { passImagePaths } from "@fidelly/jobs";
import { downloadToken } from "@fidelly/wallet-apple";
import { loyaltyClassOf, loyaltyObjectOf, saveToWalletUrl } from "@fidelly/wallet-google";
import { assetUrl } from "@/lib/assets";
import { appleWalletConfig } from "@/server/apple-wallet";
import { googleWalletConfig } from "@/server/google-wallet";

/** What the new card's pass shows, from what the sign-up already has in hand. */
function contentOf(card: Card, customer: Customer, signup: SignupBranch): PassContent | null {
  if (signup.program === null) return null;
  return {
    card,
    holderName: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
    businessName: signup.business.name,
    logoPath: passLogoPath(signup.program, signup.business.logoPath),
    program: signup.program,
    // The sync job adds the confirmed pin to the class; the save link does not need it.
    branch: { name: signup.branch.name, address: signup.branch.address, location: null },
    // A new card has no birthday benefit or campaign message yet.
    birthdayBenefit: null,
    message: null,
  };
}

/** "Save to Google Wallet" link for this content, built locally (no call to Google). */
export function googleSaveLink(content: PassContent, now: Date): string | null {
  const google = googleWalletConfig();
  if (google === null) return null;
  const paths = passImagePaths(content);
  const view = {
    ...content,
    images: { logoUrl: assetUrl(paths.logo), progressUrl: assetUrl(paths.strip) },
  };
  return saveToWalletUrl(
    google,
    {
      loyaltyClass: loyaltyClassOf(google.issuerId, view),
      loyaltyObject: loyaltyObjectOf(google.issuerId, view),
    },
    now,
  );
}

/** Signed 10-minute download path of a card's Apple pass; null without the certificate. */
export function appleDownloadPath(card: Pick<Card, "id" | "businessId">, now: Date): string | null {
  const apple = appleWalletConfig();
  if (apple?.certificates == null) return null;
  const token = downloadToken(
    apple.authSecret,
    { cardId: card.id, businessId: card.businessId },
    now,
  );
  return `/api/wallet/apple/${token}`;
}

/**
 * The "add to wallet" link of a card just issued (CLAUDE.md §2.7), built locally so the customer
 * never waits for Google or Apple (§4.3). null when that wallet is not configured (Apple without
 * the certificate shows "disponible pronto").
 */
export function walletLinkFor(
  issued: { readonly card: Card; readonly customer: Customer; readonly signup: SignupBranch },
  now: Date,
): string | null {
  const { card } = issued;
  if (card.platform === "apple") return appleDownloadPath(card, now);
  if (card.platform !== "google") return null;
  const content = contentOf(card, issued.customer, issued.signup);
  return content === null ? null : googleSaveLink(content, now);
}
