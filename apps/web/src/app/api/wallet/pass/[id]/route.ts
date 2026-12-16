import { z } from "zod";
import { paths } from "@/lib/paths";
import { readPassLink } from "@/server/pass-links";
import { publicRoute } from "@/server/public-route";

/**
 * Where a reissue QR points (CLAUDE.md §2.7). Redirects to the wallet link the owner prepared
 * (Google save link or the signed Apple download); reads nothing from the database.
 */
export const GET = publicRoute({
  name: "pass.link",
  params: z.object({ id: z.string().min(1).max(64) }),
  handler: async ({ params, request }) => {
    const target = await readPassLink(params.id);
    const location = target ?? new URL(paths.passLinkExpired, request.url).toString();
    return new Response(null, {
      status: 303,
      headers: { location, "cache-control": "no-store", "referrer-policy": "no-referrer" },
    });
  },
});
