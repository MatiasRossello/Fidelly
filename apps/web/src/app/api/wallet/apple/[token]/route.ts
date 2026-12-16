import { issuePass, readDownloadToken } from "@fidelly/wallet-apple";
import { businessIdSchema, cardIdSchema } from "@fidelly/domain";
import { z } from "zod";
import { appleWalletConfig } from "@/server/apple-wallet";
import { publicRoute } from "@/server/public-route";
import { withAppleWebService } from "../../../../v1/_service/apple";

/**
 * Download of a new card's Apple pass, from the signed link shown after sign-up (10 minutes).
 * Creates the pass's serial and token on the first download (CLAUDE.md §4.4).
 */
export const GET = publicRoute({
  name: "apple.download",
  params: z.object({ token: z.string().min(10).max(512) }),
  handler: async ({ params }) => {
    const secret = appleWalletConfig()?.authSecret;
    const claims = secret ? readDownloadToken(secret, params.token, new Date()) : null;
    if (claims === null) return new Response(null, { status: 404 });
    return withAppleWebService((deps) =>
      issuePass(deps, {
        cardId: cardIdSchema.parse(claims.cardId),
        businessId: businessIdSchema.parse(claims.businessId),
      }),
    );
  },
});
