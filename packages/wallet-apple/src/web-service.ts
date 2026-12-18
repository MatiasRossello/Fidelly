import "server-only";
import type {
  ApplePassRecord,
  ApplePassRegistry,
  BusinessId,
  CardId,
  Clock,
  PassContentSource,
  SecureTokens,
  StripRenderer,
} from "@fidelly/domain";
import { applePassToken, authTokenMatches, hashAuthToken, passAuthToken } from "./auth-token";
import { passFiles } from "./bundle";
import { buildPassJson } from "./pass-json";
import { signPass, type AppleCertificates } from "./sign";

export interface AppleWalletConfig {
  readonly passTypeIdentifier: string;
  readonly teamIdentifier: string;
  /** Public origin; the device calls `${webServiceURL}/v1/...`. */
  readonly webServiceURL: string;
  /** Derives each pass's authentication token (passAuthToken). */
  readonly authSecret: string;
  /** null until the Pass Type ID certificate exists: the feature flag (CLAUDE.md §4.4). */
  readonly certificates: AppleCertificates | null;
}

export interface AppleWebServiceDeps {
  readonly config: AppleWalletConfig;
  readonly registry: ApplePassRegistry;
  readonly passes: PassContentSource;
  readonly renderer: StripRenderer;
  readonly clock: Clock;
  readonly tokens: SecureTokens;
  /** Reads the business logo from Storage; null if missing. */
  readonly logo: (path: string) => Promise<Uint8Array | null>;
}

/** What the route answers; the handler only turns it into an HTTP response. */
export type AppleReply =
  | { readonly status: 200 | 201; readonly json?: unknown }
  | { readonly status: 200; readonly pkpass: Buffer; readonly lastModified: Date }
  | { readonly status: 204 | 304 | 401 | 404 | 503 };

const SERIAL_BYTES = 24;

/** The pass of the request, only if the token matches; unknown serials look the same (401). */
async function authorized(
  deps: AppleWebServiceDeps,
  serialNumber: string,
  authorization: string | null,
): Promise<ApplePassRecord | null> {
  const token = applePassToken(authorization);
  if (token === null) return null;
  const record = await deps.registry.findBySerial(serialNumber);
  if (record === null || !authTokenMatches(token, record.authTokenHash)) return null;
  return record;
}

const otherPassType = (deps: AppleWebServiceDeps, passTypeIdentifier: string) =>
  passTypeIdentifier !== deps.config.passTypeIdentifier;

/** POST /v1/devices/{device}/registrations/{passType}/{serial}: 201 new, 200 already registered. */
export async function registerDevice(
  deps: AppleWebServiceDeps,
  request: {
    readonly deviceLibraryId: string;
    readonly passTypeIdentifier: string;
    readonly serialNumber: string;
    readonly pushToken: string;
    readonly authorization: string | null;
  },
): Promise<AppleReply> {
  if (otherPassType(deps, request.passTypeIdentifier)) return { status: 404 };
  const record = await authorized(deps, request.serialNumber, request.authorization);
  if (record === null) return { status: 401 };
  const outcome = await deps.registry.register({
    deviceLibraryId: request.deviceLibraryId,
    serialNumber: record.serialNumber,
    businessId: record.businessId,
    pushToken: request.pushToken,
  });
  return { status: outcome === "created" ? 201 : 200 };
}

/** DELETE of the same path. When no device holds the pass any more, the card counts as removed. */
export async function unregisterDevice(
  deps: AppleWebServiceDeps,
  request: {
    readonly deviceLibraryId: string;
    readonly passTypeIdentifier: string;
    readonly serialNumber: string;
    readonly authorization: string | null;
  },
): Promise<AppleReply> {
  if (otherPassType(deps, request.passTypeIdentifier)) return { status: 404 };
  const record = await authorized(deps, request.serialNumber, request.authorization);
  if (record === null) return { status: 401 };
  const { remaining } = await deps.registry.unregister(
    request.deviceLibraryId,
    record.serialNumber,
  );
  if (remaining === 0) await deps.registry.markRemovedFromWallet(record.cardId, deps.clock.now());
  return { status: 200 };
}

/** `passesUpdatedSince` is the opaque tag we returned before: milliseconds since the epoch. */
function sinceTag(tag: string | null): Date | null {
  return tag !== null && /^\d{1,15}$/.test(tag) ? new Date(Number(tag)) : null;
}

/** GET /v1/devices/{device}/registrations/{passType}?passesUpdatedSince=: 204 when nothing changed. */
export async function updatedSerials(
  deps: AppleWebServiceDeps,
  request: {
    readonly deviceLibraryId: string;
    readonly passTypeIdentifier: string;
    readonly passesUpdatedSince: string | null;
  },
): Promise<AppleReply> {
  if (otherPassType(deps, request.passTypeIdentifier)) return { status: 404 };
  const { serialNumbers, lastUpdated } = await deps.registry.serialsUpdatedSince(
    request.deviceLibraryId,
    sinceTag(request.passesUpdatedSince),
  );
  if (serialNumbers.length === 0 || lastUpdated === null) return { status: 204 };
  return { status: 200, json: { serialNumbers, lastUpdated: String(lastUpdated.getTime()) } };
}

/** Builds and signs the current pass of a card. Requires the certificate (feature flag). */
async function signedPass(
  deps: AppleWebServiceDeps,
  record: ApplePassRecord,
  certificates: AppleCertificates,
): Promise<Buffer | null> {
  const content = await deps.passes.load(record.cardId);
  if (content === null) return null;
  const { config } = deps;
  const passJson = buildPassJson(content, {
    passTypeIdentifier: config.passTypeIdentifier,
    teamIdentifier: config.teamIdentifier,
    serialNumber: record.serialNumber,
    authenticationToken: passAuthToken(config.authSecret, record.serialNumber),
    webServiceURL: config.webServiceURL,
  });
  const files = await passFiles({
    passJson,
    logo: content.logoPath === null ? null : await deps.logo(content.logoPath),
    strip: {
      stamps: content.card.stamps,
      stampsRequired: content.program.stampsRequired,
      milestones: content.program.milestones.map((milestone) => milestone.stamp),
      backgroundColor: content.program.design.backgroundColor,
      foregroundColor: content.program.design.foregroundColor,
      gradient: content.program.design.gradient,
      stampIcon: content.program.design.stampIcon,
    },
    renderer: deps.renderer,
  });
  return signPass(files, certificates);
}

/** HTTP dates have second precision. */
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** GET /v1/passes/{passType}/{serial}, honouring If-Modified-Since. */
export async function latestPass(
  deps: AppleWebServiceDeps,
  request: {
    readonly passTypeIdentifier: string;
    readonly serialNumber: string;
    readonly authorization: string | null;
    readonly ifModifiedSince: Date | null;
  },
): Promise<AppleReply> {
  const { certificates } = deps.config;
  if (certificates === null) return { status: 503 };
  if (otherPassType(deps, request.passTypeIdentifier)) return { status: 404 };
  const record = await authorized(deps, request.serialNumber, request.authorization);
  if (record === null) return { status: 401 };
  if (
    request.ifModifiedSince !== null &&
    seconds(record.updatedAt) <= seconds(request.ifModifiedSince)
  ) {
    return { status: 304 };
  }
  const pkpass = await signedPass(deps, record, certificates);
  if (pkpass === null) return { status: 401 };
  return { status: 200, pkpass, lastModified: record.updatedAt };
}

/** First download of a card's pass (sign-up page): creates its serial and token on the way. */
export async function issuePass(
  deps: AppleWebServiceDeps,
  card: { readonly cardId: CardId; readonly businessId: BusinessId },
): Promise<AppleReply> {
  const { certificates } = deps.config;
  if (certificates === null) return { status: 503 };
  const serialNumber = deps.tokens.random(SERIAL_BYTES);
  const record = await deps.registry.ensure({
    cardId: card.cardId,
    businessId: card.businessId,
    serialNumber,
    authTokenHash: hashAuthToken(passAuthToken(deps.config.authSecret, serialNumber)),
  });
  const pkpass = await signedPass(deps, record, certificates);
  if (pkpass === null) return { status: 404 };
  return { status: 200, pkpass, lastModified: record.updatedAt };
}
