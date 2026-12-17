import { beforeEach, describe, expect, it } from "vitest";
import {
  enrollCustomer,
  enrollmentFormSchema,
  findSignupBranch,
  MARKETING_TEXT_VERSION,
  presentEnrollment,
  PRIVACY_TEXT_VERSION,
  type Branch,
  type Business,
  type Card,
  type SecureTokens,
} from "../src";
import { aBranch, aBusiness, aProgram } from "./support/fixtures";
import { InMemoryEnrollmentRepository } from "./support/in-memory-enrollment-repository";
import { fixedClock, sequentialIds } from "./support/in-memory-repositories";

const JOIN_CODE = "abcdefgh23";
const token = (n: number) => `${"t".repeat(42)}${String.fromCharCode(64 + n)}`;

function counterTokens(): SecureTokens {
  let next = 0;
  return { random: () => token(++next) };
}

const form = (overrides: Record<string, unknown> = {}) => ({
  firstName: "  Ana ",
  lastName: "Pérez",
  email: " Ana.Perez@Example.com ",
  birthDate: "1990-05-20",
  privacyAccepted: true,
  marketingConsent: false,
  ...overrides,
});

describe("enrollCustomer (CLAUDE.md §2.7)", () => {
  let business: Business;
  let branch: Branch;
  let repository: InMemoryEnrollmentRepository;
  const clock = fixedClock("2026-12-15T13:00:00.000Z");

  const deps = () => ({
    enrollment: repository,
    clock,
    ids: sequentialIds(),
    tokens: counterTokens(),
  });

  beforeEach(() => {
    business = aBusiness();
    branch = aBranch(business.id);
    repository = new InMemoryEnrollmentRepository();
    repository.addBranch(JOIN_CODE, {
      available: true,
      business,
      branch,
      program: aProgram(branch, { status: "active" }),
    });
  });

  it("issues a card at 0 stamps with a public token and a CardIssued event", async () => {
    const result = await enrollCustomer(deps(), {
      joinCode: JOIN_CODE,
      form: form(),
      platform: "google",
    });
    expect(result.ok && result.value.kind).toBe("issued");
    const [stored] = repository.enrollments;
    expect(stored?.customer).toMatchObject({
      firstName: "Ana",
      email: "ana.perez@example.com",
      branchId: branch.id,
      businessId: business.id,
      privacyTextVersion: PRIVACY_TEXT_VERSION,
      marketingConsentAt: null,
      marketingTextVersion: null,
    });
    expect(stored?.card).toMatchObject({
      stamps: 0,
      cycle: 1,
      status: "in_progress",
      platform: "google",
      publicToken: token(1),
    });
    expect(stored?.event).toMatchObject({
      type: "CardIssued",
      payload: { cardId: stored?.card.id, platform: "google" },
    });
  });

  it("stores the marketing consent with its date and text version when given", async () => {
    await enrollCustomer(deps(), {
      joinCode: JOIN_CODE,
      form: form({ marketingConsent: true }),
      platform: null,
    });
    expect(repository.enrollments[0]?.customer).toMatchObject({
      marketingConsentAt: clock.now(),
      marketingTextVersion: MARKETING_TEXT_VERSION,
    });
  });

  it("answers 'existing' for an email already in the branch, whatever its case", async () => {
    await enrollCustomer(deps(), { joinCode: JOIN_CODE, form: form(), platform: "google" });
    const again = await enrollCustomer(deps(), {
      joinCode: JOIN_CODE,
      form: form({ email: "ANA.PEREZ@example.com", firstName: "Otra" }),
      platform: "google",
    });
    expect(again).toEqual({ ok: true, value: { kind: "existing" } });
    expect(repository.enrollments).toHaveLength(1);
  });

  it("refuses an unknown or malformed join code", async () => {
    for (const joinCode of ["zzzzzzzzzz", "ABCDEFGH23", "../etc", ""]) {
      const result = await enrollCustomer(deps(), { joinCode, form: form(), platform: null });
      expect(result).toEqual({ ok: false, error: { code: "branch_not_found" } });
    }
  });

  it("refuses a branch without an active program", async () => {
    for (const program of [null, aProgram(branch), aProgram(branch, { status: "archived" })]) {
      repository.addBranch(JOIN_CODE, { available: true, business, branch, program });
      const result = await enrollCustomer(deps(), {
        joinCode: JOIN_CODE,
        form: form(),
        platform: null,
      });
      expect(result).toEqual({ ok: false, error: { code: "no_active_program" } });
    }
    expect(repository.enrollments).toEqual([]);
  });

  it("refuses when the program stops being active between the page and the form", async () => {
    repository.programUnavailable = true;
    const result = await enrollCustomer(deps(), {
      joinCode: JOIN_CODE,
      form: form(),
      platform: null,
    });
    expect(result).toEqual({ ok: false, error: { code: "no_active_program" } });
  });

  it.each([
    ["privacy not accepted", { privacyAccepted: false }],
    ["empty first name", { firstName: "   " }],
    ["name too long", { lastName: "x".repeat(61) }],
    ["invalid email", { email: "ana@" }],
    ["not a date", { birthDate: "20/05/1990" }],
    ["impossible date", { birthDate: "1990-02-30" }],
    ["born in the future", { birthDate: "2026-12-16" }],
    ["older than 120 years", { birthDate: "1906-12-14" }],
    ["marketing missing", { marketingConsent: undefined }],
  ])("refuses an invalid form: %s", async (_case, overrides) => {
    const result = await enrollCustomer(deps(), {
      joinCode: JOIN_CODE,
      form: form(overrides),
      platform: null,
    });
    expect(result).toEqual({ ok: false, error: { code: "invalid_customer" } });
    expect(repository.enrollments).toEqual([]);
  });

  it("accepts the limits: born today and exactly 120 years ago", async () => {
    for (const [birthDate, email] of [
      ["2026-12-15", "hoy@example.com"],
      ["1906-12-15", "centenaria@example.com"],
    ] as const) {
      const result = await enrollCustomer(deps(), {
        joinCode: JOIN_CODE,
        form: form({ birthDate, email }),
        platform: null,
      });
      expect(result.ok).toBe(true);
    }
  });

  it("parses its own output to the same value (action wrapper + use case)", () => {
    const once = enrollmentFormSchema.parse(form());
    expect(enrollmentFormSchema.parse(once)).toEqual(once);
  });

  it("finds the sign-up page only for a well-formed, known code", async () => {
    expect(await findSignupBranch(repository, JOIN_CODE)).not.toBeNull();
    expect(await findSignupBranch(repository, "abcdefgh2")).toBeNull();
  });
});

describe("presentEnrollment ([SUPUESTO] email repetido)", () => {
  it("shows the same message for a new and an existing email; only a new card is offered", () => {
    const business = aBusiness();
    const branch = aBranch(business.id);
    const card = { id: "card", publicToken: token(1) } as unknown as Card;
    const issued = presentEnrollment({
      kind: "issued",
      card,
      customer: {} as never,
      signup: { available: true, business, branch, program: null },
    });
    const existing = presentEnrollment({ kind: "existing" });
    expect(issued.message).toBe(existing.message);
    expect(issued.newCard).toBe(card);
    expect(existing.newCard).toBeNull();
  });
});
