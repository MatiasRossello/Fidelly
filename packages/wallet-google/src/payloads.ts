import "server-only";
import { progressText, type PassView } from "@fidelly/domain";

/** Google Wallet LoyaltyClass / LoyaltyObject (only the fields Fidelly sets). */
export interface LoyaltyClass {
  readonly id: string;
  readonly issuerName: string;
  readonly programName: string;
  readonly programLogo: GoogleImage;
  readonly hexBackgroundColor: string;
  readonly reviewStatus: "UNDER_REVIEW";
  readonly countryCode: "AR";
  readonly merchantLocations: readonly { readonly latitude: number; readonly longitude: number }[];
}

export interface LoyaltyObject {
  readonly id: string;
  readonly classId: string;
  readonly state: "ACTIVE" | "INACTIVE";
  readonly accountName: string;
  readonly loyaltyPoints: { readonly label: string; readonly balance: { readonly string: string } };
  readonly barcode: {
    readonly type: "QR_CODE";
    readonly value: string;
    readonly alternateText: string;
  };
  readonly heroImage: GoogleImage;
  /** Transient: only on the request that should alert the customer (3 per pass in 24 h). */
  readonly notifyPreference?: "NOTIFY_ON_UPDATE";
  readonly textModulesData: readonly {
    readonly id: string;
    readonly header: string;
    readonly body: string;
  }[];
  /** The latest campaign message, kept on every replace (PUT would drop it otherwise). */
  readonly messages?: readonly GoogleMessage[];
}

/** A message on an object; TEXT_AND_NOTIFY also alerts the customer (3 per pass in 24 h). */
export interface GoogleMessage {
  readonly id: string;
  readonly header: string;
  readonly body: string;
  readonly messageType: "TEXT" | "TEXT_AND_NOTIFY";
}

export function messageOf(
  message: { readonly id: string; readonly body: string },
  notify: boolean,
): GoogleMessage {
  return {
    id: `campaign-${message.id}`,
    header: "Novedades",
    body: message.body,
    messageType: notify ? "TEXT_AND_NOTIFY" : "TEXT",
  };
}

interface GoogleImage {
  readonly sourceUri: { readonly uri: string };
  readonly contentDescription: {
    readonly defaultValue: { readonly language: string; readonly value: string };
  };
}

// The market is Argentina (CLAUDE.md §1); pass texts follow Spanish.
const LANGUAGE = "es";

function image(uri: string, description: string): GoogleImage {
  return {
    sourceUri: { uri },
    contentDescription: { defaultValue: { language: LANGUAGE, value: description } },
  };
}

/** Class ids: `{issuerId}.{suffix}`, suffix of letters, digits, `.`, `_` or `-`. */
export const classIdOf = (issuerId: string, programId: string) =>
  `${issuerId}.program-${programId}`;
export const objectIdOf = (issuerId: string, cardId: string) => `${issuerId}.card-${cardId}`;

/** One class per program (CLAUDE.md §4.5). Nearby notices only with a confirmed pin (§2.6). */
export function loyaltyClassOf(issuerId: string, view: PassView): LoyaltyClass {
  const { program, branch } = view;
  const location = program.proximity.enabled ? branch.location : null;
  return {
    id: classIdOf(issuerId, program.id),
    issuerName: view.businessName,
    programName: program.name,
    programLogo: image(view.images.logoUrl, view.businessName),
    hexBackgroundColor: program.design.backgroundColor,
    reviewStatus: "UNDER_REVIEW",
    countryCode: "AR",
    merchantLocations: location
      ? [{ latitude: location.latitude, longitude: location.longitude }]
      : [],
  };
}

/**
 * One object per card: progress "7/10", the QR with the public token (CLAUDE.md §5.2), the
 * birthday benefit (§2.4) and the latest campaign message (§2.5), unless `withMessage` is false.
 */
export function loyaltyObjectOf(
  issuerId: string,
  view: PassView,
  notify = false,
  withMessage = true,
): LoyaltyObject {
  const { card, program } = view;
  const progress = progressText(card.stamps, program.stampsRequired);
  const modules = [
    { id: "reward", header: "Premio", body: program.rewardDescription },
    // Partial rewards along the card (ADR 0011).
    ...(program.milestones.length === 0
      ? []
      : [
          {
            id: "milestones",
            header: "Premios en el camino",
            body: program.milestones
              .map((milestone) => `Sello ${String(milestone.stamp)}: ${milestone.reward}`)
              .join("\n"),
          },
        ]),
    ...(view.birthdayBenefit === null
      ? []
      : [{ id: "birthday", header: "¡Feliz cumpleaños!", body: view.birthdayBenefit.text }]),
    { id: "branch", header: "Sucursal", body: view.branch.name },
    ...(program.terms === "" ? [] : [{ id: "terms", header: "Condiciones", body: program.terms }]),
  ];
  return {
    id: objectIdOf(issuerId, card.id),
    classId: classIdOf(issuerId, program.id),
    state: card.status === "voided" ? "INACTIVE" : "ACTIVE",
    accountName: view.holderName,
    loyaltyPoints: { label: "Sellos", balance: { string: progress } },
    barcode: { type: "QR_CODE", value: card.publicToken, alternateText: "" },
    heroImage: image(view.images.progressUrl, `${progress} sellos`),
    textModulesData: modules,
    ...(withMessage && view.message !== null ? { messages: [messageOf(view.message, false)] } : {}),
    // A change of loyaltyPoints.balance with this field alerts the customer (CLAUDE.md §4.5).
    ...(notify ? { notifyPreference: "NOTIFY_ON_UPDATE" as const } : {}),
  };
}
