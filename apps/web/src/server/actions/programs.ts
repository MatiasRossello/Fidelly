"use server";

import {
  DrizzleBranchRepository,
  DrizzleProgramRepository,
  DrizzleProgramUsage,
} from "@fidelly/db";
import {
  activateProgram,
  archiveProgram,
  branchIdSchema,
  changeProgramImage,
  createProgram,
  duplicateProgram,
  programDetailsSchema,
  programIdSchema,
  programImageKinds,
  updateProgram,
  type Program,
} from "@fidelly/domain";
import { z } from "zod";
import { authedAction, failWith, type AuthedContext } from "@/server/safe-action";
import { clock, ids } from "@/server/runtime";
import { logger } from "@/server/logger";
import { preparePassImages } from "@/server/pass-images";
import { SupabaseAssetStorage } from "@/server/storage";

function programDeps(ctx: AuthedContext) {
  return {
    programs: new DrizzleProgramRepository(ctx.tx),
    branches: new DrizzleBranchRepository(ctx.tx),
    usage: new DrizzleProgramUsage(ctx.tx),
    clock,
    ids,
  };
}

const programTarget = z.object({ programId: programIdSchema });

function recordProgramChange(ctx: AuthedContext, change: { before: Program; after: Program }) {
  ctx.recordChange({ entityId: change.after.id, before: change.before, after: change.after });
}

/** Images are an optimisation: failing to prepare them never fails the owner's action. */
async function preparePassImagesSafely(ctx: AuthedContext, program: Program) {
  await preparePassImages(ctx, program).catch((error: unknown) => {
    logger.warn("program.pass_images_failed", { error: String(error) });
  });
}

export const createProgramAction = authedAction
  .metadata({ action: "program.create", audit: { entity: "program" } })
  .inputSchema(z.object({ branchId: branchIdSchema, details: programDetailsSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await createProgram(programDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: result.value.id, before: null, after: result.value });
    return { id: result.value.id };
  });

export const updateProgramAction = authedAction
  .metadata({ action: "program.update", audit: { entity: "program" } })
  .inputSchema(programTarget.extend({ details: programDetailsSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await updateProgram(programDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (!result.ok) failWith(result.error);
    recordProgramChange(ctx, result.value);
    await preparePassImagesSafely(ctx, result.value.after);
    return { saved: true };
  });

export const activateProgramAction = authedAction
  .metadata({ action: "program.activate", audit: { entity: "program" } })
  .inputSchema(programTarget)
  .action(async ({ parsedInput, ctx }) => {
    const result = await activateProgram(programDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (!result.ok) failWith(result.error);
    recordProgramChange(ctx, result.value);
    await preparePassImagesSafely(ctx, result.value.after);
    return { status: result.value.after.status };
  });

export const archiveProgramAction = authedAction
  .metadata({ action: "program.archive", audit: { entity: "program" } })
  .inputSchema(programTarget)
  .action(async ({ parsedInput, ctx }) => {
    const result = await archiveProgram(programDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (!result.ok) failWith(result.error);
    recordProgramChange(ctx, result.value);
    return { status: result.value.after.status };
  });

export const duplicateProgramAction = authedAction
  .metadata({ action: "program.duplicate", audit: { entity: "program" } })
  // The client sends the translated name of the copy; the domain validates it.
  .inputSchema(programTarget.extend({ name: z.string() }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await duplicateProgram(programDeps(ctx), {
      businessId: ctx.business.id,
      ...parsedInput,
    });
    if (!result.ok) failWith(result.error);
    ctx.recordChange({ entityId: result.value.id, before: null, after: result.value });
    return { id: result.value.id };
  });

export const changeProgramImageAction = authedAction
  .metadata({ action: "program.change-image", audit: { entity: "program" } })
  .inputSchema(
    programTarget.extend({
      kind: z.enum(programImageKinds),
      file: z.instanceof(File).nullable(),
    }),
  )
  .action(async ({ parsedInput, ctx }) => {
    const data = parsedInput.file ? new Uint8Array(await parsedInput.file.arrayBuffer()) : null;
    const result = await changeProgramImage(
      { ...programDeps(ctx), assets: new SupabaseAssetStorage(ctx.supabase) },
      {
        businessId: ctx.business.id,
        programId: parsedInput.programId,
        kind: parsedInput.kind,
        data,
      },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({
      entityId: parsedInput.programId,
      before: result.value.before.images,
      after: result.value.after.images,
    });
    return { images: result.value.after.images };
  });
