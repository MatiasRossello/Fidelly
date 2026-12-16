import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createSecureServer, type Http2SecureServer } from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cardIdSchema } from "@fidelly/domain";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ApnsClient,
  ApplePushPublisher,
  outcomeOf,
  type AppleDevice,
  type AppleDeviceSource,
} from "../src";
import type { WalletPublisher } from "@fidelly/domain";
import { aView, selfSignedCertificates } from "./support";

const PASS_TYPE = "pass.ar.fidelly.test";

/** TLS certificate for the local APNs stand-in (localhost). */
function localhostCertificate(): { key: string; cert: string } {
  const directory = mkdtempSync(join(tmpdir(), "fidelly-apns-"));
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
        "-nodes",
        "-keyout",
        key,
        "-out",
        cert,
        "-days",
        "1",
        "-subj",
        "/CN=localhost",
        "-addext",
        "subjectAltName=DNS:localhost,IP:127.0.0.1",
      ],
      { stdio: "ignore" },
    );
    return { key: readFileSync(key, "utf8"), cert: readFileSync(cert, "utf8") };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

interface Received {
  readonly path: string;
  readonly topic: string;
  readonly body: string;
  readonly clientCertificate: boolean;
}

describe("APNs over HTTP/2 against a local TLS server (CLAUDE.md §4.4)", () => {
  const passCertificates = selfSignedCertificates();
  const tls = localhostCertificate();
  const received: Received[] = [];
  /** What the stand-in answers per device token. */
  const answers: Record<string, { status: number; reason?: string }> = {
    gone: { status: 410, reason: "Unregistered" },
    bad: { status: 400, reason: "BadDeviceToken" },
    busy: { status: 429, reason: "TooManyRequests" },
    topic: { status: 400, reason: "BadTopic" },
  };
  let server: Http2SecureServer;
  let origin: string;

  beforeAll(async () => {
    server = createSecureServer({
      key: tls.key,
      cert: tls.cert,
      // Like APNs: the client must present the Pass Type ID certificate.
      requestCert: true,
      rejectUnauthorized: true,
      ca: passCertificates.signerCert,
    });
    server.on("stream", (stream, headers) => {
      let body = "";
      stream.setEncoding("utf8");
      stream.on("data", (chunk: string) => (body += chunk));
      stream.on("end", () => {
        const path = String(headers[":path"]);
        const token = decodeURIComponent(path.replace("/3/device/", ""));
        received.push({
          path,
          topic: String(headers["apns-topic"]),
          body,
          clientCertificate: stream.session?.socket !== undefined,
        });
        const answer = answers[token] ?? { status: 200 };
        stream.respond({ ":status": answer.status });
        stream.end(answer.reason === undefined ? "" : JSON.stringify({ reason: answer.reason }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `https://localhost:${String((server.address() as AddressInfo).port)}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) =>
      server.close(() => {
        resolve();
      }),
    );
  });

  const client = () =>
    new ApnsClient({
      certificates: passCertificates,
      passTypeIdentifier: PASS_TYPE,
      origin,
      ca: tls.cert,
    });

  it("sends an empty dictionary to /3/device/<token> with the pass type as topic", async () => {
    received.length = 0;
    const outcomes = await client().push(["a1b2", "c3d4"]);
    expect([...outcomes.entries()]).toEqual([
      ["a1b2", "sent"],
      ["c3d4", "sent"],
    ]);
    expect(received).toEqual([
      { path: "/3/device/a1b2", topic: PASS_TYPE, body: "{}", clientCertificate: true },
      { path: "/3/device/c3d4", topic: PASS_TYPE, body: "{}", clientCertificate: true },
    ]);
  });

  it("reads APNs answers: gone or bad tokens, rate limits, configuration errors", async () => {
    const outcomes = await client().push(["gone", "bad", "busy", "topic", "fine"]);
    expect(Object.fromEntries(outcomes)).toEqual({
      gone: "invalid_token",
      bad: "invalid_token",
      busy: "retry",
      topic: "rejected",
      fine: "sent",
    });
  });

  it("without the right client certificate the server refuses: retried, never lost", async () => {
    const stranger = new ApnsClient({
      certificates: selfSignedCertificates(),
      passTypeIdentifier: PASS_TYPE,
      origin,
      ca: tls.cert,
    });
    expect(Object.fromEntries(await stranger.push(["a1b2"]))).toEqual({ a1b2: "retry" });
  });

  it("an unreachable APNs is worth retrying", async () => {
    const offline = new ApnsClient({
      certificates: passCertificates,
      passTypeIdentifier: PASS_TYPE,
      origin: "https://localhost:1",
      ca: tls.cert,
    });
    expect(Object.fromEntries(await offline.push(["a1b2"]))).toEqual({ a1b2: "retry" });
  });

  it("the publisher pushes every device and forgets the ones APNs dropped", async () => {
    const devices: AppleDevice[] = [
      { deviceLibraryId: "phone", serialNumber: "s1", pushToken: "fine" },
      { deviceLibraryId: "old-phone", serialNumber: "s1", pushToken: "gone" },
    ];
    const forgotten: AppleDevice[] = [];
    const source: AppleDeviceSource = {
      devicesOf: () => Promise.resolve(devices),
      forget: (device) => {
        forgotten.push(device);
        return Promise.resolve();
      },
    };
    const publisher: WalletPublisher = new ApplePushPublisher(client(), source);
    expect(await publisher.publish(aView(), { notify: true })).toEqual({
      ok: true,
      value: undefined,
    });
    expect(forgotten.map((device) => device.deviceLibraryId)).toEqual(["old-phone"]);
  });

  it("a rate-limited device makes the sync retry", async () => {
    const source: AppleDeviceSource = {
      devicesOf: () =>
        Promise.resolve([{ deviceLibraryId: "p", serialNumber: "s", pushToken: "busy" }]),
      forget: () => Promise.resolve(),
    };
    const pusher: WalletPublisher = new ApplePushPublisher(client(), source);
    const result = await pusher.publish(aView(), {
      notify: true,
    });
    expect(result).toEqual({ ok: false, error: { code: "wallet_unavailable" } });
    expect(cardIdSchema.safeParse(aView().card.id).success).toBe(true);
  });
});

describe("outcomeOf", () => {
  it.each([
    [200, "", "sent"],
    [410, "", "invalid_token"],
    [400, '{"reason":"DeviceTokenNotForTopic"}', "invalid_token"],
    [400, "not json", "rejected"],
    [403, '{"reason":"BadCertificate"}', "rejected"],
    [503, "", "retry"],
  ] as const)("HTTP %i %s → %s", (status, body, outcome) => {
    expect(outcomeOf(status, body)).toBe(outcome);
  });
});
