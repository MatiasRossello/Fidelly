import { expect, type APIRequestContext } from "@playwright/test";

/** Mailpit of the local Supabase stack: receives every auth email (packages/db/supabase). */
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

interface MailpitSummary {
  readonly ID: string;
  readonly Subject: string;
}

/** Waits for the newest email to `to` with a link to /auth/confirm and returns that link. */
export async function waitForAuthLink(request: APIRequestContext, to: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
          params: { query: `to:"${to}"`, limit: "1" },
        });
        const { messages } = (await search.json()) as { messages: MailpitSummary[] };
        const latest = messages[0];
        if (!latest) return null;
        const message = await request.get(`${MAILPIT_URL}/api/v1/message/${latest.ID}`);
        const { HTML } = (await message.json()) as { HTML: string };
        const href = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(HTML)?.[1];
        link = href?.replaceAll("&amp;", "&");
        return link ?? null;
      },
      { timeout: 15_000, message: `auth email for ${to}` },
    )
    .not.toBeNull();
  if (!link) throw new Error("unreachable");
  return link;
}

export async function countEmailsTo(request: APIRequestContext, to: string): Promise<number> {
  const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
    params: { query: `to:"${to}"`, limit: "50" },
  });
  const { messages } = (await search.json()) as { messages: MailpitSummary[] };
  return messages.length;
}
