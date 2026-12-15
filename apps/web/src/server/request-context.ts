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
