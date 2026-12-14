"use server";

import { DrizzleBusinessRepository } from "@fidelly/db";
import { businessNameSchema, renameBusiness } from "@fidelly/domain";
import { z } from "zod";
import { ActionError, authedAction } from "@/server/safe-action";

/** Ajustes → Comercio: rename the business. Audited by the wrapper. */
export const renameBusinessAction = authedAction
  .metadata({ action: "business.rename", audit: { entity: "business" } })
  .inputSchema(z.object({ name: businessNameSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await renameBusiness(
      { businesses: new DrizzleBusinessRepository(ctx.tx, ctx.request) },
      { businessId: ctx.business.id, name: parsedInput.name },
    );
    if (!result.ok) {
      throw new ActionError(
        result.error.code === "invalid_business_name" ? "invalid_business_name" : "forbidden",
      );
    }
    const { before, after } = result.value;
    if (before.name !== after.name) {
      ctx.recordChange({
        entityId: after.id,
        before: { name: before.name },
        after: { name: after.name },
      });
    }
    return { name: after.name };
  });
