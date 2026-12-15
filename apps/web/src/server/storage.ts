import "server-only";
import { domainError, err, ok, type AssetStorage } from "@fidelly/domain";
import { BRAND_ASSETS_BUCKET } from "@/lib/assets";
import { logger } from "@/server/logger";
import type { createSupabaseServerClient } from "@/server/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/**
 * Brand images in Supabase Storage, uploaded with the signed-in owner's session: the storage
 * policies only let members write inside their business folder (never the service role).
 */
export class SupabaseAssetStorage implements AssetStorage {
  constructor(private readonly supabase: SupabaseServerClient) {}

  async upload(path: string, data: Uint8Array) {
    const { error } = await this.supabase.storage.from(BRAND_ASSETS_BUCKET).upload(path, data, {
      contentType: "image/png",
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) {
      logger.warn("storage.upload_failed", { reason: error.message });
      return err(domainError("upload_failed"));
    }
    return ok(undefined);
  }
}
