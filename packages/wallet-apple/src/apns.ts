import "server-only";
import { connect, type ClientHttp2Session } from "node:http2";
import type { AppleCertificates } from "./sign";

/** Pass update pushes work only in production (Apple's Wallet docs). */
export const APNS_PRODUCTION = "https://api.push.apple.com";
const TIMEOUT_MS = 10_000;

/**
 * - sent: APNs accepted it.
 * - invalid_token: the device no longer takes pushes for this pass type; forget it (Apple's docs).
 * - retry: rate limited, APNs down or no answer.
 * - rejected: our side is wrong (certificate, topic); retrying will not help.
 */
export type PushOutcome = "sent" | "invalid_token" | "retry" | "rejected";

export interface ApnsConfig {
  readonly certificates: Pick<
    AppleCertificates,
    "signerCert" | "signerKey" | "signerKeyPassphrase"
  >;
  readonly passTypeIdentifier: string;
  /** APNS_PRODUCTION outside tests. */
  readonly origin?: string;
  /** Extra trusted CA, for the local test server only. */
  readonly ca?: string;
}

const INVALID_TOKEN_REASONS = new Set(["BadDeviceToken", "DeviceTokenNotForTopic", "Unregistered"]);

function reasonOf(body: string): string | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "reason" in parsed) {
      return typeof parsed.reason === "string" ? parsed.reason : null;
    }
  } catch {
    // An unreadable body only loses the detail; the status still decides.
  }
  return null;
}

export function outcomeOf(status: number, body: string): PushOutcome {
  if (status === 200) return "sent";
  if (status === 410) return "invalid_token";
  if (status === 400 && INVALID_TOKEN_REASONS.has(reasonOf(body) ?? "")) return "invalid_token";
  if (status === 429 || status >= 500) return "retry";
  return "rejected";
}

function pushOne(session: ClientHttp2Session, topic: string, token: string): Promise<PushOutcome> {
  return new Promise((resolve) => {
    const request = session.request({
      ":method": "POST",
      ":path": `/3/device/${encodeURIComponent(token)}`,
      "apns-topic": topic,
      "content-type": "application/json",
    });
    let status = 0;
    let body = "";
    request.setEncoding("utf8");
    request.setTimeout(TIMEOUT_MS, () => {
      request.close();
      resolve("retry");
    });
    request.on("response", (headers) => {
      status = headers[":status"] ?? 0;
    });
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => {
      // No status at all: the connection failed before APNs answered.
      resolve(status === 0 ? "retry" : outcomeOf(status, body));
    });
    request.on("error", () => {
      resolve("retry");
    });
    // An empty dictionary: the iPhone then asks the web service what changed.
    request.end("{}");
  });
}

/**
 * Apple Push Notification service over HTTP/2 with the Pass Type ID certificate (CLAUDE.md §4.4):
 * one connection per batch, one empty push per device token.
 */
export class ApnsClient {
  constructor(private readonly config: ApnsConfig) {}

  async push(tokens: readonly string[]): Promise<Map<string, PushOutcome>> {
    const outcomes = new Map<string, PushOutcome>();
    if (tokens.length === 0) return outcomes;
    let session: ClientHttp2Session;
    try {
      session = connect(this.config.origin ?? APNS_PRODUCTION, {
        cert: this.config.certificates.signerCert,
        key: this.config.certificates.signerKey,
        passphrase: this.config.certificates.signerKeyPassphrase,
        ...(this.config.ca === undefined ? {} : { ca: this.config.ca }),
      });
    } catch {
      for (const token of tokens) outcomes.set(token, "retry");
      return outcomes;
    }
    const failed = new Promise<"failed">((resolve) => {
      session.once("error", () => {
        resolve("failed");
      });
    });
    try {
      for (const token of tokens) {
        const outcome = await Promise.race([
          pushOne(session, this.config.passTypeIdentifier, token),
          failed,
        ]);
        outcomes.set(token, outcome === "failed" ? "retry" : outcome);
      }
    } finally {
      session.close();
    }
    return outcomes;
  }
}
