"use server";

import { DrizzlePlatformAdminRepository } from "@fidelly/db";
import { retryJobFailure, setBusinessStatus, setBusinessStatusSchema } from "@fidelly/domain";
import { InngestJobQueue } from "@fidelly/jobs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { paths } from "@/lib/paths";
import { adminAction, failWith } from "@/server/safe-action";

/** Superadmin → Comercios: suspend or reactivate a business, with a reason (Fase 6). */
export const setBusinessStatusAction = adminAction
  .metadata({ action: "platform.set-business-status", audit: { entity: "business" } })
  .inputSchema(setBusinessStatusSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await setBusinessStatus(
      { platform: new DrizzlePlatformAdminRepository(ctx.tx) },
      parsedInput,
    );
    if (!result.ok) failWith(result.error);
    const { businessId, before, after, changed } = result.value;
    if (changed) ctx.recordChange({ businessId, entityId: businessId, before, after });
    revalidatePath(paths.admin, "layout");
    return { status: after.status, previous: before.status, changed };
  });

/** Superadmin → Fallos: enqueue a failed job again and mark it resolved (CLAUDE.md §4.3). */
export const retryJobFailureAction = adminAction
  .metadata({ action: "platform.retry-job", audit: { entity: "job_failure" } })
  .inputSchema(z.object({ failureId: z.number().int().positive() }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await retryJobFailure(
      { platform: new DrizzlePlatformAdminRepository(ctx.tx), jobs: new InngestJobQueue() },
      parsedInput,
    );
    if (!result.ok) failWith(result.error);
    const { failureId, job, businessId } = result.value;
    ctx.recordChange({
      businessId,
      entityId: String(failureId),
      before: { resolved: false },
      after: { resolved: true, job },
    });
    revalidatePath(paths.admin, "layout");
    return { failureId };
  });
