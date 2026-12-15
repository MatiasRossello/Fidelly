import { describe, expect, inject, it } from "vitest";

/**
 * The Data API (PostgREST and GraphQL) stays off (ADR 0002): with it, an owner's JWT could
 * PATCH businesses, insert audit rows or call register_business directly, bypassing the
 * action wrappers and the audit log. Auth must keep working.
 */
describe("Supabase Data API", () => {
  const { API_URL, PUBLISHABLE_KEY } = inject("supabase");
  const headers = { apikey: PUBLISHABLE_KEY, "content-type": "application/json" };

  it("does not serve tables over REST", async () => {
    const response = await fetch(`${API_URL}/rest/v1/businesses`, { headers });
    expect(response.ok).toBe(false);
  });

  it("does not serve RPC calls", async () => {
    const response = await fetch(`${API_URL}/rest/v1/rpc/register_business`, {
      method: "POST",
      headers,
      body: "{}",
    });
    expect(response.ok).toBe(false);
  });

  it("does not serve GraphQL", async () => {
    const response = await fetch(`${API_URL}/graphql/v1`, {
      method: "POST",
      headers,
      body: JSON.stringify({ query: "{ __typename }" }),
    });
    expect(response.ok).toBe(false);
  });

  it("keeps Auth available", async () => {
    const response = await fetch(`${API_URL}/auth/v1/health`, { headers });
    expect(response.ok).toBe(true);
  });
});
