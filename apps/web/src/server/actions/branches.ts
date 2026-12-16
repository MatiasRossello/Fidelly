"use server";

import { DrizzleBranchRepository, DrizzleProgramRepository } from "@fidelly/db";
import {
  archiveBranch,
  branchDetailsSchema,
  branchIdSchema,
  coordinatesSchema,
  createBranch,
  geocodeQuerySchema,
  locateBranchPin,
  suggestBranchLocation,
  updateBranch,
} from "@fidelly/domain";
import { GeorefGeocoder } from "@fidelly/geo";
import { z } from "zod";
import { authedAction, failWith, userAction } from "@/server/safe-action";
import { clock, ids } from "@/server/runtime";

const geocoder = new GeorefGeocoder();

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

/**
 * Suggested pin for the map (Georef) while the owner types the address. Touches no business
 * data, so it runs without the RLS transaction of authedAction: a slow Georef never holds a
 * pooled connection. Rate limited.
 */
export const suggestBranchLocationAction = userAction
  .metadata({ action: "branch.suggest-location" })
  .inputSchema(z.object({ address: geocodeQuerySchema }))
  .action(async ({ parsedInput }) => {
    const result = await suggestBranchLocation({ geocoder }, parsedInput);
    if (!result.ok) failWith(result.error);
    return { coordinates: result.value };
  });

/** Town of a pin the owner moved on the map (Georef), to fill an empty "Ciudad". Rate limited. */
export const locateBranchPinAction = userAction
  .metadata({ action: "branch.locate-pin" })
  .inputSchema(z.object({ coordinates: coordinatesSchema }))
  .action(async ({ parsedInput }) => {
    const result = await locateBranchPin({ geocoder }, parsedInput);
    if (!result.ok) failWith(result.error);
    return { city: result.value };
  });
