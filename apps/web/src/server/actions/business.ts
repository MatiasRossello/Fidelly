"use server";

import { DrizzleBusinessRepository } from "@fidelly/db";
import {
  birthdayBenefitSchema,
  businessSettingsSchema,
  changeBusinessLogo,
  updateBirthdayBenefit,
  settingsOf,
  updateBusinessSettings,
} from "@fidelly/domain";
import { z } from "zod";
import { authedAction, failWith } from "@/server/safe-action";
import { ids } from "@/server/runtime";
import { SupabaseAssetStorage } from "@/server/storage";

/** Ajustes → Comercio: name, language, brand colours and contact. Audited by the wrapper. */
export const updateBusinessSettingsAction = authedAction
  .metadata({ action: "business.update-settings", audit: { entity: "business" } })
  .inputSchema(businessSettingsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await updateBusinessSettings(
      { businesses: new DrizzleBusinessRepository(ctx.tx, ctx.request) },
      { businessId: ctx.business.id, settings: parsedInput },
    );
    if (!result.ok) failWith(result.error);
    const { before, after } = result.value;
    if (before !== after) {
      ctx.recordChange({
        entityId: after.id,
        before: settingsOf(before),
        after: settingsOf(after),
      });
    }
    return settingsOf(after);
  });

/** Uploads (or removes, with `file: null`) the business logo. PNG only, checked by its bytes. */
export const changeBusinessLogoAction = authedAction
  .metadata({ action: "business.change-logo", audit: { entity: "business" } })
  .inputSchema(z.object({ file: z.instanceof(File).nullable() }))
  .action(async ({ parsedInput, ctx }) => {
    const data = parsedInput.file ? new Uint8Array(await parsedInput.file.arrayBuffer()) : null;
    const result = await changeBusinessLogo(
      {
        businesses: new DrizzleBusinessRepository(ctx.tx, ctx.request),
        assets: new SupabaseAssetStorage(ctx.supabase),
        ids,
      },
      { businessId: ctx.business.id, data },
    );
    if (!result.ok) failWith(result.error);
    const { before, after } = result.value;
    if (before !== after) {
      ctx.recordChange({
        entityId: after.id,
        before: { logoPath: before.logoPath },
        after: { logoPath: after.logoPath },
      });
    }
    return { logoPath: after.logoPath };
  });

/**
 * Ajustes → Comercio → Cumpleaños: the same benefit all year, for every program (CLAUDE.md §2.4,
 * ADR 0011). Benefits already granted keep the text they had.
 */
export const updateBirthdayBenefitAction = authedAction
  .metadata({ action: "business.update-birthday", audit: { entity: "business" } })
  .inputSchema(birthdayBenefitSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await updateBirthdayBenefit(
      { businesses: new DrizzleBusinessRepository(ctx.tx, ctx.request) },
      { businessId: ctx.business.id, birthday: parsedInput },
    );
    if (!result.ok) failWith(result.error);
    const { before, after } = result.value;
    if (before !== after) ctx.recordChange({ entityId: ctx.business.id, before, after });
    return after;
  });
