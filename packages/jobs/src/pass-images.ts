import "server-only";
import { createHash } from "node:crypto";
import type { PassContent, PassImageStore, StripRenderer } from "@fidelly/domain";

export interface StorageConfig {
  /** Supabase project URL. */
  readonly url: string;
  /** Secret key (service_role): background jobs only (CLAUDE.md §6.2). */
  readonly secretKey: string;
  /** Public bucket Google fetches images from. */
  readonly bucket: string;
}

type MakePng = () => Promise<Uint8Array>;

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/**
 * Where a pass's images live in the bucket: deterministic, so the sign-up page can put the same
 * URLs in the Google save link that the sync job fills a moment later.
 */
export function passImagePaths(content: {
  readonly program: PassContent["program"];
  readonly logoPath: string | null;
  readonly card: { readonly stamps: number };
}): {
  readonly strip: string;
  readonly logo: string;
  readonly placeholderLogo: boolean;
} {
  const { design, stampsRequired } = content.program;
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        design.backgroundColor,
        design.foregroundColor,
        stampsRequired,
        // Partial rewards change the strip: they get their own folder.
        content.program.milestones.map((milestone) => milestone.stamp),
        // Only programs with a gradient add it, so existing image folders stay the same.
        ...(design.gradient ? [design.gradient.from, design.gradient.to] : []),
        // Earned stamps show the program's icon.
        design.stampIcon,
      ]),
    )
    .digest("hex")
    .slice(0, 16);
  const folder = `${content.program.businessId}/passes/${content.program.id}/${fingerprint}`;
  return {
    strip: `${folder}/strip-${String(content.card.stamps)}.png`,
    logo: content.logoPath ?? `${folder}/logo.png`,
    placeholderLogo: content.logoPath === null,
  };
}

/**
 * Pass images in Supabase Storage, cached by program design and stamp count (CLAUDE.md §4.4):
 * `{business}/passes/{program}/{design}/strip-{n}.png`. A design change gets a new folder, so
 * passes never show a stale image. Uploaded only when missing.
 */
export class SupabasePassImageStore implements PassImageStore {
  constructor(
    private readonly storage: StorageConfig,
    private readonly renderer: StripRenderer,
    private readonly placeholderLogo: (
      background: string,
      foreground: string,
    ) => Promise<Uint8Array>,
  ) {}

  publicUrl(path: string): string {
    return `${this.storage.url}/storage/v1/object/public/${this.storage.bucket}/${encodePath(path)}`;
  }

  async urlsFor(content: PassContent) {
    const { design, stampsRequired } = content.program;
    const paths = passImagePaths(content);
    await this.ensure(paths.strip, () =>
      this.renderer.render(
        {
          stamps: content.card.stamps,
          stampsRequired,
          milestones: content.program.milestones.map((milestone) => milestone.stamp),
          backgroundColor: design.backgroundColor,
          foregroundColor: design.foregroundColor,
          gradient: design.gradient,
          stampIcon: design.stampIcon,
        },
        3,
      ),
    );
    if (paths.placeholderLogo) {
      await this.ensure(paths.logo, () =>
        this.placeholderLogo(design.backgroundColor, design.foregroundColor),
      );
    }
    return { logoUrl: this.publicUrl(paths.logo), progressUrl: this.publicUrl(paths.strip) };
  }

  private async ensure(path: string, make: MakePng): Promise<void> {
    const head = await fetch(this.publicUrl(path), {
      method: "HEAD",
      signal: AbortSignal.timeout(5000),
    });
    if (head.ok) return;
    const upload = await fetch(
      `${this.storage.url}/storage/v1/object/${this.storage.bucket}/${encodePath(path)}`,
      {
        method: "POST",
        headers: {
          apikey: this.storage.secretKey,
          "Content-Type": "image/png",
          "x-upsert": "true",
        },
        body: Buffer.from(await make()),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!upload.ok) throw new Error(`storage upload failed: ${String(upload.status)}`);
  }
}
