import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  cardIdSchema,
  domainError,
  err,
  ok,
  passLogoPath,
  publicTokenSchema,
  syncCardPass,
  type PassContent,
  type PassView,
  type Result,
  type WalletPublisher,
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
};
const images = { logoUrl: "https://x.test/logo.png", progressUrl: "https://x.test/strip.png" };

function recordingPublisher(result: Result<undefined, WalletPublishError> = ok(undefined)) {
  const published: PassView[] = [];
  const publisher: WalletPublisher = {
    platform: "google",
    publish: (view) => {
      published.push(view);
      return Promise.resolve(result);
    },
  };
  return { publisher, published };
}

const deps = (publisher: WalletPublisher, found: PassContent | null = content) => ({
  passes: { load: () => Promise.resolve(found) },
  images: { urlsFor: () => Promise.resolve(images) },
  publishers: [publisher],
});

describe("syncCardPass (CLAUDE.md §4.3)", () => {
  it("publishes the card's current content with its image URLs", async () => {
    const { publisher, published } = recordingPublisher();
    const result = await syncCardPass(deps(publisher), {
      cardId: content.card.id,
      platform: "google",
    });
    expect(result).toEqual(ok("published"));
    expect(published).toEqual([{ ...content, images }]);
  });

  it("skips platforms without a server-side publisher (Apple pulls its pass)", async () => {
    const { publisher, published } = recordingPublisher();
    const result = await syncCardPass(deps(publisher), {
      cardId: content.card.id,
      platform: "apple",
    });
    expect(result).toEqual(ok("skipped"));
    expect(published).toEqual([]);
  });

  it("reports a card that no longer exists", async () => {
    const { publisher } = recordingPublisher();
    const result = await syncCardPass(deps(publisher, null), {
      cardId: content.card.id,
      platform: "google",
    });
    expect(result).toEqual(err(domainError("card_not_found")));
  });

  it("passes the wallet's error through so the job can retry or give up", async () => {
    const { publisher } = recordingPublisher(err(domainError("wallet_unavailable")));
    const result = await syncCardPass(deps(publisher), {
      cardId: content.card.id,
      platform: "google",
    });
    expect(result).toEqual(err(domainError("wallet_unavailable")));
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
