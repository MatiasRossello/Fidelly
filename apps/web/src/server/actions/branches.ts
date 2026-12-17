"use server";

import { DrizzleBranchRepository, DrizzleProgramRepository } from "@fidelly/db";
import {
  archiveBranch,
  branchDetailsSchema,
  branchIdSchema,
  coordinatesSchema,
  createBranch,
  updateBranch,
} from "@fidelly/domain";
import { z } from "zod";
import { authedAction, failWith } from "@/server/safe-action";
import { clock, ids } from "@/server/runtime";

/** The pin confirmed on the form's map, or null when the owner did not confirm one. */
const pinSchema = coordinatesSchema.nullable();

export const createBranchAction = authedAction
  .metadata({ action: "branch.create", audit: { entity: "branch" } })
  .inputSchema(z.object({ details: branchDetailsSchema, location: pinSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await createBranch(
      { branches: new DrizzleBranchRepository(ctx.tx), clock, ids },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: result.value.id, before: null, after: result.value });
    return { id: result.value.id };
  });

export const updateBranchAction = authedAction
  .metadata({ action: "branch.update", audit: { entity: "branch" } })
  .inputSchema(
    z.object({ branchId: branchIdSchema, details: branchDetailsSchema, location: pinSchema }),
  )
  .action(async ({ parsedInput, ctx }) => {
    const result = await updateBranch(
      { branches: new DrizzleBranchRepository(ctx.tx), clock },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: parsedInput.branchId, ...result.value });
    return { locationConfirmed: result.value.after.location !== null };
  });

export const archiveBranchAction = authedAction
  .metadata({ action: "branch.archive", audit: { entity: "branch" } })
  .inputSchema(z.object({ branchId: branchIdSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await archiveBranch(
      {
        branches: new DrizzleBranchRepository(ctx.tx),
        programs: new DrizzleProgramRepository(ctx.tx),
        clock,
      },
      { businessId: ctx.business.id, branchId: parsedInput.branchId },
    );
    if (!result.ok) failWith(result.error);
    const { branch, archivedDrafts } = result.value;
    ctx.recordChange({ entityId: branch.id, before: branch, after: null });
    for (const draft of archivedDrafts) {
      ctx.recordChange({
        entity: "program",
        entityId: draft.after.id,
        before: draft.before,
        after: draft.after,
      });
    }
    return { archived: true };
  });
