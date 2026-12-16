import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  cardIdSchema,
  domainError,
  err,
  ok,
  passLogoPath,
  publicTokenSchema,
  deliverCampaignMessage,
  syncCardPass,
  type PassContent,
  type PassMessage,
  type PassView,
  type Result,
  type WalletPublisher,
  type NotificationLedger,
  type WalletPublishError,
} from "../src";
import { aBranch, aBusiness, aProgram } from "./support/fixtures";

const business = aBusiness();
const branch = aBranch(business.id);
const content: PassContent = {
  card: {
    id: cardIdSchema.parse(randomUUID()),
    publicToken: publicTokenSchema.parse("c".repeat(43)),
    stamps: 3,
    cycle: 1,
    status: "in_progress",
  },
  holderName: "Ana Pérez",
  businessName: business.name,
  logoPath: null,
  program: aProgram(branch),
  branch: { name: branch.name, address: branch.address, location: null },
  birthdayBenefit: null,
  message: null,
};
const images = { logoUrl: "https://x.test/logo.png", progressUrl: "https://x.test/strip.png" };

function recordingPublisher(
  result: Result<undefined, WalletPublishError> = ok(undefined),
  platform: WalletPublisher["platform"] = "google",
) {
  const published: { view: PassView; notify: boolean }[] = [];
  const messages: { view: PassView; message: PassMessage; notify: boolean }[] = [];
  const publisher: WalletPublisher = {
    platform,
    publish: (view, options) => {
      published.push({ view, notify: options.notify });
      return Promise.resolve(result);
    },
    publishMessage: (view, message, options) => {
      messages.push({ view, message, notify: options.notify });
      return Promise.resolve(result);
    },
  };
  return { publisher, published, messages };
}

/** Ledger double: allows `allowed` claims and records what was asked. */
function ledger(allowed = 3) {
  const claims: { eventId: string; limit: number; since: Date }[] = [];
  const notifications: NotificationLedger = {
    claim: (request) => {
      claims.push(request);
      return Promise.resolve(claims.length <= allowed);
    },
  };
  return { notifications, claims };
}

const now = new Date("2026-12-16T15:00:00.000Z");
const deps = (
  publisher: WalletPublisher,
  found: PassContent | null = content,
  notifications: NotificationLedger = ledger().notifications,
) => ({
  passes: { load: () => Promise.resolve(found) },
  images: { urlsFor: () => Promise.resolve(images) },
  publishers: [publisher],
  notifications,
  clock: { now: () => now },
});

const input = (overrides: { platform?: "apple" | "google"; notify?: boolean } = {}) => ({
  cardId: content.card.id,
  platform: overrides.platform ?? ("google" as const),
  eventId: randomUUID(),
  notify: overrides.notify ?? false,
});

describe("syncCardPass (CLAUDE.md §4.3)", () => {
  it("publishes the card's current content with its image URLs", async () => {
    const { publisher, published } = recordingPublisher();
    const result = await syncCardPass(deps(publisher), input());
    expect(result).toEqual(ok("published"));
    expect(published).toEqual([{ view: { ...content, images }, notify: false }]);
  });

  it("skips platforms without a server-side publisher (Apple without its certificate)", async () => {
    const { publisher, published } = recordingPublisher();
    const result = await syncCardPass(deps(publisher), input({ platform: "apple" }));
    expect(result).toEqual(ok("skipped"));
    expect(published).toEqual([]);
  });

  it("reports a card that no longer exists", async () => {
    const { publisher } = recordingPublisher();
    const result = await syncCardPass(deps(publisher, null), input());
    expect(result).toEqual(err(domainError("card_not_found")));
  });

  it("passes the wallet's error through so the job can retry or give up", async () => {
    const { publisher } = recordingPublisher(err(domainError("wallet_unavailable")));
    const result = await syncCardPass(deps(publisher), input());
    expect(result).toEqual(err(domainError("wallet_unavailable")));
  });
});

describe("notifications (CLAUDE.md §2.5: 3 per pass every 24 h on Google)", () => {
  it("claims one of the pass's notifications over the last 24 hours", async () => {
    const { publisher, published } = recordingPublisher();
    const { notifications, claims } = ledger();
    const sync = input({ notify: true });
    await syncCardPass(deps(publisher, content, notifications), sync);
    expect(published[0]?.notify).toBe(true);
    expect(claims).toEqual([
      expect.objectContaining({
        eventId: sync.eventId,
        limit: 3,
        since: new Date("2026-12-15T15:00:00.000Z"),
      }),
    ]);
  });

  it("past the limit the pass is still updated, without a notification", async () => {
    const { publisher, published } = recordingPublisher();
    const { notifications } = ledger(0);
    const result = await syncCardPass(
      deps(publisher, content, notifications),
      input({ notify: true }),
    );
    expect(result).toEqual(ok("published"));
    expect(published[0]?.notify).toBe(false);
  });

  it("does not spend a notification on silent updates", async () => {
    const { publisher } = recordingPublisher();
    const { notifications, claims } = ledger();
    await syncCardPass(deps(publisher, content, notifications), input({ notify: false }));
    expect(claims).toEqual([]);
  });

  it("Apple is not counted: its push is what makes the iPhone refresh", async () => {
    const { publisher, published } = recordingPublisher(ok(undefined), "apple");
    const { notifications, claims } = ledger(0);
    await syncCardPass(
      deps(publisher, content, notifications),
      input({ platform: "apple", notify: true }),
    );
    expect(published[0]?.notify).toBe(true);
    expect(claims).toEqual([]);
  });
});

describe("passLogoPath", () => {
  it("prefers the card design's logo and falls back to the business logo", () => {
    const withLogo = { images: { logoPath: "b/programs/p/logo.png" } };
    const without = { images: { logoPath: null } };
    expect(passLogoPath(withLogo, "b/logo.png")).toBe("b/programs/p/logo.png");
    expect(passLogoPath(without, "b/logo.png")).toBe("b/logo.png");
    expect(passLogoPath(without, null)).toBeNull();
  });
});

describe("deliverCampaignMessage (CLAUDE.md §2.5)", () => {
  const message = { id: randomUUID(), body: "2x1 en cafés este viernes" };
  const delivery = () => ({
    cardId: content.card.id,
    platform: "google" as const,
    claimId: randomUUID(),
    message,
  });

  it("puts the message on the pass and notifies while within the limit", async () => {
    const { publisher, messages } = recordingPublisher();
    const result = await deliverCampaignMessage(deps(publisher), delivery());
    expect(result).toEqual(ok({ notified: true }));
    expect(messages).toEqual([{ view: { ...content, images, message }, message, notify: true }]);
  });

  it("the fourth notification of the day to one Google pass goes without notifying", async () => {
    const { publisher, messages } = recordingPublisher();
    const { notifications } = ledger(3);
    const results = [];
    for (let sent = 0; sent < 4; sent++) {
      results.push(
        await deliverCampaignMessage(deps(publisher, content, notifications), delivery()),
      );
    }
    expect(results).toEqual([
      ok({ notified: true }),
      ok({ notified: true }),
      ok({ notified: true }),
      ok({ notified: false }),
    ]);
    expect(messages.map((sent) => sent.notify)).toEqual([true, true, true, false]);
  });

  it("skips platforms without a server-side publisher", async () => {
    const { publisher } = recordingPublisher(ok(undefined), "google");
    const result = await deliverCampaignMessage(deps(publisher), {
      ...delivery(),
      platform: "apple",
    });
    expect(result).toEqual(ok("skipped"));
  });
});
