import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { dataCollection, scrubEvent, sentryOptions } from "../src/sentry/options";

const email = "cliente.real@example.com";

describe("Sentry options", () => {
  it("removes personal data from every part of an error event", () => {
    const event: ErrorEvent = {
      type: undefined,
      message: `Login failed for ${email}`,
      exception: {
        values: [
          {
            type: "Error",
            value: `duplicate key ${email}`,
            stacktrace: {
              frames: [
                {
                  context_line: `throw new Error("${email}")`,
                  pre_context: [email],
                  post_context: [email],
                },
              ],
            },
          },
        ],
      },
      server_name: "LAPTOP-OWNER",
      request: {
        method: "POST",
        url: "https://app.test/auth/confirm?token_hash=abc&type=email",
        query_string: "token_hash=abc&type=email",
        headers: { cookie: "sb-access=1", authorization: "Bearer x", accept: "text/html" },
        cookies: { "sb-access": "1" },
        data: { email, password: "p" },
      },
      user: { id: "u1", email, ip_address: "1.2.3.4" },
      extra: { customer: { firstName: "Ana", birthDate: "1990-01-01" }, step: "register" },
      breadcrumbs: [{ message: `fetch /api?email=${email}`, data: { email } }],
      contexts: { os: { name: "Windows" } },
    };

    const result = scrubEvent(event);
    const serialized = JSON.stringify(result);
    for (const secret of [
      email,
      "Ana",
      "1990-01-01",
      "Bearer x",
      "sb-access",
      "token_hash=abc",
      "1.2.3.4",
      '"p"',
    ]) {
      expect(serialized).not.toContain(secret);
    }
    expect(result.user).toBeUndefined();
    expect(result.server_name).toBeUndefined();
    expect(result.request?.cookies).toBeUndefined();
    expect(result.request?.method).toBe("POST");
    expect(result.extra?.step).toBe("register");
    expect(result.contexts?.os?.name).toBe("Windows");
  });

  it("lets the SDK collect nothing personal by itself", () => {
    expect(dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
  });

  it("is off without a DSN", () => {
    expect(sentryOptions(undefined, "local").enabled).toBe(false);
    expect(sentryOptions("https://k@o1.ingest.sentry.io/1", "production").tracesSampleRate).toBe(
      0.1,
    );
  });
});
