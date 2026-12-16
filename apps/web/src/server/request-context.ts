import "server-only";
import { headers } from "next/headers";
import { z } from "zod";

export interface RequestContext {
  readonly ip: string | null;
  readonly userAgent: string | null;
}

const ipSchema = z.union([z.ipv4(), z.ipv6()]);

/**
 * Client IP and user agent for rate limiting and the audit log. On Vercel the platform
 * overwrites `x-forwarded-for` with the real client IP; values that are not an IP are dropped.
 */
export async function getRequestContext(): Promise<RequestContext> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = forwarded ?? list.get("x-real-ip") ?? undefined;
  const ip = ipSchema.safeParse(candidate);
  const userAgent = list.get("user-agent");
  return {
    ip: ip.success ? ip.data : null,
    userAgent: userAgent ? userAgent.slice(0, 512) : null,
  };
}

const hostSchema = z
  .string()
  .regex(/^[a-z0-9.-]+(:\d{1,5})?$/i)
  .max(253);

/**
 * The origin the visitor is using (`https://fidelly.com.ar`, the `*.vercel.app` alias or
 * `http://localhost:3000`), from the request's host. null when the host is missing or malformed.
 * Links that must come back to the same browser session, such as the Google sign-in return with
 * its PKCE cookie, are built on it; Supabase still checks them against its allow list.
 */
export function originFrom(list: Pick<Headers, "get">): string | null {
  const host = hostSchema.safeParse(list.get("x-forwarded-host") ?? list.get("host"));
  if (!host.success) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host.data);
  const forwarded = list.get("x-forwarded-proto");
  const protocol = local && forwarded !== "https" ? "http" : "https";
  return `${protocol}://${host.data.toLowerCase()}`;
}

export async function requestOrigin(): Promise<string | null> {
  return originFrom(await headers());
}
