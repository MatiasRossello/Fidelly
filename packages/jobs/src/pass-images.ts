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
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([design.backgroundColor, design.foregroundColor, stampsRequired]))
      .digest("hex")
      .slice(0, 16);
    const folder = `${content.program.businessId}/passes/${content.program.id}/${fingerprint}`;
    const strip = `${folder}/strip-${String(content.card.stamps)}.png`;
    await this.ensure(strip, () =>
      this.renderer.render(
        {
          stamps: content.card.stamps,
          stampsRequired,
          backgroundColor: design.backgroundColor,
          foregroundColor: design.foregroundColor,
        },
        3,
      ),
    );
    let logo = content.logoPath;
    if (logo === null) {
      logo = `${folder}/logo.png`;
      await this.ensure(logo, () =>
        this.placeholderLogo(design.backgroundColor, design.foregroundColor),
      );
    }
    return { logoUrl: this.publicUrl(logo), progressUrl: this.publicUrl(strip) };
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
