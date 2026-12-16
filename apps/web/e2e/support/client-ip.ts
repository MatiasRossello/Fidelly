import { randomBytes } from "node:crypto";

/**
 * Headers that make a browser context look like its own visitor to the rate limits. Off Vercel
 * the app reads the client IP from x-forwarded-for; a random address in the IPv6 documentation
 * range (2001:db8::/32) keeps a test that exhausts a per-IP limit from blocking the others,
 * which otherwise all share 127.0.0.1.
 */
export function ownClientIp(): Record<string, string> {
  const groups = Array.from({ length: 6 }, () => randomBytes(2).toString("hex"));
  return { "x-forwarded-for": `2001:db8:${groups.join(":")}` };
}
