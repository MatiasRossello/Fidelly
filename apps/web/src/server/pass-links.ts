import "server-only";
import { randomBytes } from "node:crypto";
import { redis, redisKey } from "@/server/redis";

/** How long a reissue QR works: the customer scans it at the counter. */
export const PASS_LINK_TTL_SECONDS = 10 * 60;

/** 32 random bytes in base64url: unguessable, short enough for a QR anyone can read. */
const linkIdPattern = /^[A-Za-z0-9_-]{43}$/;

/**
 * Keeps a wallet link (Google save URL or the Apple download path) under a random id for ten
 * minutes, so the QR on the counter's screen stays short. The link was built with the owner's
 * session; the public route only redirects to it (CLAUDE.md §6.2: no service_role there).
 */
export async function storePassLink(target: string): Promise<string> {
  const id = randomBytes(32).toString("base64url");
  await redis.set(redisKey(`pass-link:${id}`), target, { ex: PASS_LINK_TTL_SECONDS });
  return id;
}

/** The stored link, or null when the id is malformed, unknown or expired. */
export async function readPassLink(id: string): Promise<string | null> {
  if (!linkIdPattern.test(id)) return null;
  const target = await redis.get<string>(redisKey(`pass-link:${id}`));
  return typeof target === "string" ? target : null;
}
