import "server-only";
import { ping } from "./functions/ping";
import { engagementFunctions } from "./functions/engagement";
import { walletFunctions, type WalletJobDeps } from "./functions/wallet";

export { inngest } from "./client";
export { campaignDeliver, outboxPending, systemPing, walletSyncCard } from "./events";
export { InngestJobQueue } from "./job-queue";
export { passImagePaths, SupabasePassImageStore, type StorageConfig } from "./pass-images";
export type { WalletJobDeps } from "./functions/wallet";

/** Every function served by apps/web/src/app/api/inngest, wired with the app's configuration. */
export function createFunctions(deps: WalletJobDeps) {
  return [ping, ...walletFunctions(deps), ...engagementFunctions(deps)];
}
