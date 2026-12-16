import "server-only";
import {
  domainError,
  err,
  ok,
  type CardId,
  type PassView,
  type Result,
  type WalletPublisher,
  type WalletPublishError,
} from "@fidelly/domain";
import type { ApnsClient } from "./apns";

export interface AppleDevice {
  readonly deviceLibraryId: string;
  readonly serialNumber: string;
  readonly pushToken: string;
}

/** Devices registered for a card's pass (apple_registrations, written by the web service). */
export interface AppleDeviceSource {
  devicesOf(cardId: CardId): Promise<readonly AppleDevice[]>;
  forget(device: AppleDevice): Promise<void>;
}

/**
 * WalletPublisher for iPhone (CLAUDE.md §4.4): the pass itself is served by the web service, so
 * "publishing" is telling each device to ask for it. The trigger on cards already made the pass
 * newer; a push to a device that is up to date is harmless, so retries may repeat pushes.
 */
export class ApplePushPublisher implements WalletPublisher {
  readonly platform = "apple" as const;

  constructor(
    private readonly apns: Pick<ApnsClient, "push">,
    private readonly devices: AppleDeviceSource,
  ) {}

  /** Every change gets a push: without it the iPhone does not ask for the new pass. */
  async publish(view: PassView): Promise<Result<void, WalletPublishError>> {
    const devices = await this.devices.devicesOf(view.card.id);
    const tokens = [...new Set(devices.map((device) => device.pushToken))];
    const outcomes = await this.apns.push(tokens);
    for (const device of devices) {
      if (outcomes.get(device.pushToken) === "invalid_token") await this.devices.forget(device);
    }
    const results = [...outcomes.values()];
    if (results.includes("retry")) return err(domainError("wallet_unavailable"));
    if (results.includes("rejected")) return err(domainError("wallet_rejected"));
    return ok(undefined);
  }

  /**
   * The served pass already carries the latest campaign message (its field has a changeMessage),
   * so delivering one is the same push. Apple has no notification limit.
   */
  publishMessage(view: PassView): Promise<Result<void, WalletPublishError>> {
    return this.publish(view);
  }
}
