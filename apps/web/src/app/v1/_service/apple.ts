import "server-only";
import { randomBytes } from "node:crypto";
import { DrizzleApplePassRegistry, DrizzlePassContentSource } from "@fidelly/db";
import { withServiceRole } from "@fidelly/db/admin";
import {
  SharpStripRenderer,
  type AppleReply,
  type AppleWebServiceDeps,
} from "@fidelly/wallet-apple";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assetUrl } from "@/lib/assets";
import { appleWalletConfig } from "@/server/apple-wallet";
import { database } from "@/server/db";

const renderer = new SharpStripRenderer();

async function downloadLogo(path: string): Promise<Uint8Array | null> {
  const response = await fetch(assetUrl(path), { signal: AbortSignal.timeout(5000) });
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

/**
 * Runs a web service call as service_role (CLAUDE.md §6.2: the Apple web service is one of the
 * two places allowed). Devices are not users: the pass token is checked by the protocol.
 * 404 when Apple Wallet is not configured at all.
 */
export async function withAppleWebService(
  work: (deps: AppleWebServiceDeps) => Promise<AppleReply>,
): Promise<Response> {
  const config = appleWalletConfig();
  if (config === null) return new Response(null, { status: 404 });
  const reply = await withServiceRole(database(), (tx) =>
    work({
      config,
      registry: new DrizzleApplePassRegistry(tx),
      passes: new DrizzlePassContentSource(tx),
      renderer,
      clock: { now: () => new Date() },
      tokens: { random: (bytes) => randomBytes(bytes).toString("base64url") },
      logo: downloadLogo,
    }),
  );
  return toResponse(reply);
}

function toResponse(reply: AppleReply): Response {
  if ("pkpass" in reply) {
    return new Response(new Uint8Array(reply.pkpass), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Last-Modified": reply.lastModified.toUTCString(),
        "Cache-Control": "no-store",
      },
    });
  }
  if ("json" in reply && reply.json !== undefined) {
    return NextResponse.json(reply.json, { status: reply.status });
  }
  return new Response(null, { status: reply.status });
}

/** Path segments of the web service (Apple "Wallet Passes" web service, v1). */
export const segments = {
  deviceLibraryId: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  passTypeIdentifier: z.string().regex(/^pass\.[A-Za-z0-9.-]{1,200}$/),
  serialNumber: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
};

export function ifModifiedSince(header: string | null): Date | null {
  if (header === null) return null;
  const date = new Date(header);
  return Number.isNaN(date.getTime()) ? null : date;
}
