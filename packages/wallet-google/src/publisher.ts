import "server-only";
import {
  domainError,
  err,
  ok,
  type PassMessage,
  type PassView,
  type PublishOptions,
  type Result,
  type WalletPublisher,
  type WalletPublishError,
} from "@fidelly/domain";
import { JWT } from "google-auth-library";
import type { GoogleWalletConfig } from "./config";
import { loyaltyClassOf, loyaltyObjectOf, messageOf, objectIdOf } from "./payloads";

const API = "https://walletobjects.googleapis.com/walletobjects/v1";
const SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";
const TIMEOUT_MS = 10_000;

type Resource = "loyaltyClass" | "loyaltyObject";

/** Minimal HTTP surface of the authorized client, so the status handling is testable. */
export interface WalletHttp {
  request(options: {
    readonly url: string;
    readonly method: "GET" | "POST" | "PUT";
    readonly data?: unknown;
  }): Promise<{ readonly status: number; readonly data: unknown }>;
}

function statusOf(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: { status?: unknown } }).response;
  return typeof response?.status === "number" ? response.status : null;
}

/** 429 and 5xx (or no answer at all) are worth retrying; other 4xx mean the payload is wrong. */
function failureOf(error: unknown): WalletPublishError {
  const status = statusOf(error);
  return status === null || status === 429 || status >= 500
    ? domainError("wallet_unavailable")
    : domainError("wallet_rejected");
}

/** Google Wallet REST client authorized as the service account (wallet_object.issuer scope). */
export function googleWalletHttp(config: GoogleWalletConfig): WalletHttp {
  const client = new JWT({
    email: config.serviceAccount.client_email,
    key: config.serviceAccount.private_key,
    scopes: [SCOPE],
  });
  return {
    async request(options) {
      const response = await client.request({ ...options, timeout: TIMEOUT_MS, retry: false });
      return { status: response.status, data: response.data };
    },
  };
}

/** Insert; when it already exists (409), replace it with the current content. Idempotent. */
async function upsert(
  http: WalletHttp,
  resource: Resource,
  body: { readonly id: string },
): Promise<Result<void, WalletPublishError>> {
  try {
    await http.request({ url: `${API}/${resource}`, method: "POST", data: body });
    return ok(undefined);
  } catch (error) {
    if (statusOf(error) !== 409) return err(failureOf(error));
  }
  try {
    await http.request({
      url: `${API}/${resource}/${encodeURIComponent(body.id)}`,
      method: "PUT",
      data: body,
    });
    return ok(undefined);
  } catch (error) {
    return err(failureOf(error));
  }
}

/** WalletPublisher for Android (CLAUDE.md §4.5): class per program, object per card. */
export class GoogleWalletPublisher implements WalletPublisher {
  readonly platform = "google" as const;

  constructor(
    private readonly config: GoogleWalletConfig,
    private readonly http: WalletHttp = googleWalletHttp(config),
  ) {}

  async publish(
    view: PassView,
    options: PublishOptions = { notify: false },
  ): Promise<Result<void, WalletPublishError>> {
    const saved = await upsert(
      this.http,
      "loyaltyClass",
      loyaltyClassOf(this.config.issuerId, view),
    );
    if (!saved.ok) return saved;
    return upsert(
      this.http,
      "loyaltyObject",
      loyaltyObjectOf(this.config.issuerId, view, options.notify),
    );
  }

  /**
   * A campaign message (CLAUDE.md §2.5). Without a notification the object is simply replaced
   * with the message on it. With one, the object is saved without it and the message goes through
   * addMessage with TEXT_AND_NOTIFY, the call Google documents for alerting the customer; a 409
   * means it is already there.
   */
  async publishMessage(
    view: PassView,
    message: PassMessage,
    options: PublishOptions,
  ): Promise<Result<void, WalletPublishError>> {
    const saved = await upsert(
      this.http,
      "loyaltyClass",
      loyaltyClassOf(this.config.issuerId, view),
    );
    if (!saved.ok) return saved;
    const object = loyaltyObjectOf(this.config.issuerId, view, false, !options.notify);
    const stored = await upsert(this.http, "loyaltyObject", object);
    if (!stored.ok || !options.notify) return stored;
    try {
      await this.http.request({
        url: `${API}/loyaltyObject/${encodeURIComponent(objectIdOf(this.config.issuerId, view.card.id))}/addMessage`,
        method: "POST",
        data: { message: messageOf(message, true) },
      });
      return ok(undefined);
    } catch (error) {
      return statusOf(error) === 409 ? ok(undefined) : err(failureOf(error));
    }
  }

  /** Reads a resource back (integration tests and diagnostics). */
  async read(resource: Resource, id: string): Promise<unknown> {
    const response = await this.http.request({
      url: `${API}/${resource}/${encodeURIComponent(id)}`,
      method: "GET",
    });
    return response.data;
  }
}
