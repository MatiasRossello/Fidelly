import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "../src/security/csp";

const base = {
  nonce: "abc123==",
  connectSources: ["https://project.supabase.co"],
  formActionSources: ["https://project.supabase.co"],
  upgradeInsecureRequests: true,
};

describe("buildContentSecurityPolicy", () => {
  it("never allows inline or eval in production", () => {
    const csp = buildContentSecurityPolicy({ ...base, isDevelopment: false });
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("script-src 'self' 'nonce-abc123==' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc123=='");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("connect-src 'self' https://project.supabase.co");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("adds extra image origins after the defaults", () => {
    const csp = buildContentSecurityPolicy({
      ...base,
      isDevelopment: false,
      imageSources: ["https://tiles.openfreemap.org"],
    });
    expect(csp).toContain("img-src 'self' blob: data: https://tiles.openfreemap.org");
  });

  it("allows eval only in development (React debugging), never inline", () => {
    const csp = buildContentSecurityPolicy({ ...base, isDevelopment: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("'unsafe-inline'");
  });

  it("omits upgrade-insecure-requests on plain HTTP", () => {
    const csp = buildContentSecurityPolicy({
      ...base,
      isDevelopment: false,
      upgradeInsecureRequests: false,
    });
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
});

describe("createNonce", () => {
  it("returns 128 random bits, different every time", () => {
    const nonces = new Set(Array.from({ length: 100 }, createNonce));
    expect(nonces.size).toBe(100);
    for (const nonce of nonces) {
      expect(atob(nonce)).toHaveLength(16);
    }
  });
});
