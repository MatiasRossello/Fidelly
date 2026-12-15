"use server";

import { DrizzleBranchRepository, DrizzleProgramRepository } from "@fidelly/db";
import {
  addressSchema,
  archiveBranch,
  branchDetailsSchema,
  branchIdSchema,
  confirmBranchLocation,
  coordinatesSchema,
  createBranch,
  suggestBranchLocation,
  updateBranch,
} from "@fidelly/domain";
import { GeorefGeocoder } from "@fidelly/geo";
import { z } from "zod";
import { authedAction, failWith, userAction } from "@/server/safe-action";
import { clock, ids } from "@/server/runtime";

const geocoder = new GeorefGeocoder();

export const createBranchAction = authedAction
  .metadata({ action: "branch.create", audit: { entity: "branch" } })
  .inputSchema(branchDetailsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await createBranch(
      { branches: new DrizzleBranchRepository(ctx.tx), clock, ids },
      { businessId: ctx.business.id, details: parsedInput },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: result.value.id, before: null, after: result.value });
    return { id: result.value.id };
  });

export const updateBranchAction = authedAction
  .metadata({ action: "branch.update", audit: { entity: "branch" } })
  .inputSchema(z.object({ branchId: branchIdSchema, details: branchDetailsSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await updateBranch(
      { branches: new DrizzleBranchRepository(ctx.tx) },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: parsedInput.branchId, ...result.value });
    return { locationConfirmed: result.value.after.location !== null };
  });

export const confirmBranchLocationAction = authedAction
  .metadata({ action: "branch.confirm-location", audit: { entity: "branch" } })
  .inputSchema(z.object({ branchId: branchIdSchema, coordinates: coordinatesSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await confirmBranchLocation(
      { branches: new DrizzleBranchRepository(ctx.tx), clock },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({
      entityId: parsedInput.branchId,
      before: { location: result.value.before.location },
      after: { location: result.value.after.location },
    });
    return { confirmed: true };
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

/**
 * Suggested pin for the map (Georef). Touches no business data, so it runs without the RLS
 * transaction of authedAction: a slow Georef never holds a pooled connection. Rate limited.
 */
export const suggestBranchLocationAction = userAction
  .metadata({ action: "branch.suggest-location" })
  .inputSchema(z.object({ address: addressSchema }))
  .action(async ({ parsedInput }) => {
    const result = await suggestBranchLocation({ geocoder }, parsedInput);
    if (!result.ok) failWith(result.error);
    return { coordinates: result.value };
  });
