import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { env } from "@/env";
import { logger } from "@/server/logger";
import { rateLimits } from "@/server/rate-limit";
import { getRequestContext, type RequestContext } from "@/server/request-context";

export type RouteErrorCode = "invalid_request" | "rate_limited" | "forbidden_origin" | "internal";

const statusByCode: Record<RouteErrorCode, number> = {
  invalid_request: 400,
  forbidden_origin: 403,
  rate_limited: 429,
  internal: 500,
};

interface PublicRouteOptions<
  Query extends z.ZodType,
  Body extends z.ZodType,
  Params extends z.ZodType,
> {
  /** `area.verb`, used as the rate-limit key. */
  readonly name: string;
  /** Per-IP limit; `publicIp` (30 per 10 minutes) unless the route says otherwise. */
  readonly limit?: "publicIp" | "appleDevices";
  /** Dynamic route segments, e.g. `{ serialNumber }`. */
  readonly params?: Params;
  readonly query?: Query;
  readonly body?: Body;
  /** How errors look to the client; JSON `{ error }` by default. Redirect routes override it. */
  readonly onError?: (code: RouteErrorCode, request: NextRequest) => Response;
  readonly handler: (input: {
    readonly request: NextRequest;
    readonly context: RequestContext;
    readonly params: z.infer<Params>;
    readonly query: z.infer<Query>;
    readonly body: z.infer<Body>;
  }) => Promise<Response>;
}

const appOrigin = new URL(env.NEXT_PUBLIC_APP_URL).origin;

function jsonError(code: RouteErrorCode): Response {
  return NextResponse.json({ error: code }, { status: statusByCode[code] });
}

/**
 * The only way to write a public route handler (CLAUDE.md §6.1 and §6.4): rate limit per IP,
 * Zod for query and body, CORS closed (no Access-Control-* headers, writes only from this
 * origin) and normalized errors that never leak internals.
 */
export function publicRoute<
  Query extends z.ZodType = z.ZodUndefined,
  Body extends z.ZodType = z.ZodUndefined,
  Params extends z.ZodType = z.ZodUndefined,
>(options: PublicRouteOptions<Query, Body, Params>) {
  const fail = (code: RouteErrorCode, request: NextRequest) =>
    options.onError ? options.onError(code, request) : jsonError(code);

  return async function route(
    request: NextRequest,
    segment?: { readonly params: Promise<unknown> },
  ): Promise<Response> {
    const isWrite = !["GET", "HEAD"].includes(request.method);
    const origin = request.headers.get("origin");
    if (isWrite && origin !== null && origin !== appOrigin)
      return fail("forbidden_origin", request);

    const context = await getRequestContext();
    const decision = await rateLimits[options.limit ?? "publicIp"].limit(
      `${options.name}:${context.ip ?? "unknown"}`,
    );
    if (!decision.allowed) return fail("rate_limited", request);

    const params = options.params
      ? options.params.safeParse(await segment?.params)
      : { success: true as const, data: undefined };
    if (!params.success) return fail("invalid_request", request);

    const query = options.query
      ? options.query.safeParse(Object.fromEntries(request.nextUrl.searchParams))
      : { success: true as const, data: undefined };
    if (!query.success) return fail("invalid_request", request);

    let body: { success: true; data: unknown } | { success: false } = {
      success: true,
      data: undefined,
    };
    if (options.body) {
      const raw: unknown = await request.json().catch(() => undefined);
      body = options.body.safeParse(raw);
    }
    if (!body.success) return fail("invalid_request", request);

    try {
      return await options.handler({
        request,
        context,
        params: params.data as z.infer<Params>,
        query: query.data as z.infer<Query>,
        body: body.data as z.infer<Body>,
      });
    } catch (error) {
      logger.error("route.failed", error, { route: options.name });
      return fail("internal", request);
    }
  };
}
