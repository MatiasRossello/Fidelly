import "server-only";
import { passLogoPath, type Program } from "@fidelly/domain";
import { passImagePaths } from "@fidelly/jobs";
import { placeholderLogo, SharpStripRenderer } from "@fidelly/wallet-apple";
import { assetUrl } from "@/lib/assets";
import type { AuthedContext } from "@/server/safe-action";
import { SupabaseAssetStorage } from "@/server/storage";

const renderer = new SharpStripRenderer();

async function missing(path: string): Promise<boolean> {
  const response = await fetch(assetUrl(path), {
    method: "HEAD",
    signal: AbortSignal.timeout(5000),
  });
  return !response.ok;
}

/**
 * The images a new card's Google save link points at (empty strip and, without a logo, the
 * placeholder), uploaded when the owner activates or edits a program: the first customer's
 * button then never waits for the sync job. Uses the owner's session, not the service role
 * (CLAUDE.md §6.2). Best effort: the sync job uploads whatever is still missing.
 */
export async function preparePassImages(ctx: AuthedContext, program: Program): Promise<void> {
  if (program.status !== "active") return;
  const storage = new SupabaseAssetStorage(ctx.supabase);
  const paths = passImagePaths({
    program,
    logoPath: passLogoPath(program, ctx.business.logoPath),
    card: { stamps: 0 },
  });
  const { backgroundColor, foregroundColor } = program.design;
  if (await missing(paths.strip)) {
    const strip = await renderer.render(
      {
        stamps: 0,
        stampsRequired: program.stampsRequired,
        milestones: program.milestones.map((milestone) => milestone.stamp),
        backgroundColor,
        foregroundColor,
        gradient: program.design.gradient,
        stampIcon: program.design.stampIcon,
      },
      3,
    );
    await storage.upload(paths.strip, strip);
  }
  if (paths.placeholderLogo && (await missing(paths.logo))) {
    await storage.upload(paths.logo, await placeholderLogo(backgroundColor, foregroundColor));
  }
}
