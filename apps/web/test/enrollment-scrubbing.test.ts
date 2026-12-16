import type { ErrorEvent } from "@sentry/nextjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scrubEvent } from "../src/sentry/options";

const sentry = vi.hoisted(() => ({
  captureException: vi.fn(),
  logger: { info: vi.fn(), warn: vi.fn() },
}));
vi.mock("@sentry/nextjs", () => sentry);

const { logger } = await import("../src/server/logger");

// What a customer types in the public sign-up form (CLAUDE.md §2.7).
const form = {
  firstName: "Ana",
  lastName: "Pérez Lavalle",
  email: "ana.perez.real@example.com",
  birthDate: "1990-05-20",
  privacyAccepted: true,
  marketingConsent: false,
};
const personal = [form.firstName, form.lastName, form.email, form.birthDate];

function expectNothingPersonal(output: string) {
  for (const value of personal) expect(output).not.toContain(value);
}

describe("customer sign-up data in logs and Sentry (CLAUDE.md §6.9)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("never reaches the log lines nor what is sent to Sentry", () => {
    const lines: string[] = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation((line: string) => lines.push(line));
    }
    // A database or validation error can quote the email or the date; the form travels as
    // fields by mistake. (Names in free text cannot be recognised: code never puts them there.)
    const failure = new Error(
      `duplicate key value (email)=(${form.email}), birth_date ${form.birthDate} out of range`,
    );
    logger.error("enrollment.failed", failure, { form, customer: form });
    logger.warn("enrollment.rejected", { input: form });
    logger.info("enrollment.done", { ...form });

    expect(lines).toHaveLength(3);
    expectNothingPersonal(lines.join("\n"));
    expectNothingPersonal(
      JSON.stringify([sentry.logger.info.mock.calls, sentry.logger.warn.mock.calls]),
    );
    expect(sentry.captureException).toHaveBeenCalledOnce();
    expectNothingPersonal(JSON.stringify(sentry.captureException.mock.calls[0]?.slice(1)));

    // The exception itself goes to Sentry, which scrubs the whole event before sending.
    const event: ErrorEvent = {
      type: undefined,
      exception: { values: [{ type: "Error", value: failure.message }] },
      extra: { form },
      request: { method: "POST", url: "https://app.test/unirse/abcdefghij", data: form },
    };
    expectNothingPersonal(JSON.stringify(scrubEvent(event)));
  });
});
