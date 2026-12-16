"use server";

import {
  customerDataExport,
  DrizzleCustomerErasureRepository,
  DrizzleTagRepository,
  exportCustomers,
} from "@fidelly/db";
import {
  createTag,
  customerFiltersSchema,
  customerIdSchema,
  deleteTag,
  eraseCustomer,
  setCustomerTag,
  tagIdSchema,
  tagNameSchema,
  toCsv,
} from "@fidelly/domain";
import { z } from "zod";
import { nudgeOutbox } from "@/server/outbox";
import { clock, ids } from "@/server/runtime";
import { authedAction, failWith } from "@/server/safe-action";

/*
 * Customers and tags (CLAUDE.md §2.7, §7 Clientes). Audit entries never carry personal data:
 * they outlive an erasure, so they hold what changed, not who.
 */

export const createTagAction = authedAction
  .metadata({ action: "tag.create", audit: { entity: "tag" } })
  .inputSchema(z.object({ name: tagNameSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await createTag(
      { tags: new DrizzleTagRepository(ctx.tx), ids },
      { businessId: ctx.business.id, name: parsedInput.name },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({
      entityId: result.value.id,
      before: null,
      after: { name: result.value.name },
    });
    return { id: result.value.id };
  });

export const deleteTagAction = authedAction
  .metadata({ action: "tag.delete", audit: { entity: "tag" } })
  .inputSchema(z.object({ tagId: tagIdSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await deleteTag(
      { tags: new DrizzleTagRepository(ctx.tx) },
      { businessId: ctx.business.id, tagId: parsedInput.tagId },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({
      entityId: result.value.id,
      before: { name: result.value.name },
      after: null,
    });
  });

export const setCustomerTagAction = authedAction
  .metadata({ action: "customer.tag", audit: { entity: "customer" } })
  .inputSchema(z.object({ customerId: customerIdSchema, tagId: tagIdSchema, tagged: z.boolean() }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await setCustomerTag(
      { tags: new DrizzleTagRepository(ctx.tx) },
      { businessId: ctx.business.id, ...parsedInput },
    );
    if (!result.ok) failWith(result.error);
    if (result.value.changed) {
      ctx.recordChange({
        entityId: parsedInput.customerId,
        before: { tagId: parsedInput.tagId, tagged: !parsedInput.tagged },
        after: { tagId: parsedInput.tagId, tagged: parsedInput.tagged },
      });
    }
  });

/** Erasure on request (CLAUDE.md §2.7): data blanked, passes voided by the sync job. */
export const eraseCustomerAction = authedAction
  .metadata({ action: "customer.erase", audit: { entity: "customer" } })
  .inputSchema(z.object({ customerId: customerIdSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const result = await eraseCustomer(
      { erasure: new DrizzleCustomerErasureRepository(ctx.tx), clock, ids },
      { businessId: ctx.business.id, customerId: parsedInput.customerId },
    );
    if (!result.ok) failWith(result.error);
    ctx.recordChange({
      entityId: parsedInput.customerId,
      before: { erased: false },
      after: { erased: true, voidedCards: result.value.voidedCards.length },
    });
    nudgeOutbox("customer");
  });

const CSV_HEADER = [
  "first_name",
  "last_name",
  "email",
  "branch",
  "signed_up",
  "marketing_consent",
  "tags",
  "stamps",
  "stamps_required",
  "card_status",
  "wallet",
] as const;

/** The customers table as CSV, with the filters on screen (CLAUDE.md §7). Audited. */
export const exportCustomersAction = authedAction
  .metadata({ action: "customers.export", audit: { entity: "customer" } })
  .inputSchema(customerFiltersSchema)
  .action(async ({ parsedInput, ctx }) => {
    const rows = await exportCustomers(ctx.tx, parsedInput);
    ctx.recordChange({
      entityId: null,
      before: null,
      after: {
        exported: rows.length,
        filters: { ...parsedInput, q: parsedInput.q === "" ? "" : "…" },
      },
    });
    return {
      csv: toCsv(
        CSV_HEADER,
        rows.map((row) => [
          row.firstName,
          row.lastName,
          row.email,
          row.branchName,
          row.createdAt.toISOString(),
          row.marketingConsent,
          row.tags.join("; "),
          row.card?.stamps ?? null,
          row.card?.stampsRequired ?? null,
          row.card?.status ?? null,
          row.card?.platform ?? null,
        ]),
      ),
      count: rows.length,
    };
  });

/** Everything kept about one customer, as JSON (Ley 25.326, CLAUDE.md §6.9). Audited. */
export const exportCustomerDataAction = authedAction
  .metadata({ action: "customer.export", audit: { entity: "customer" } })
  .inputSchema(z.object({ customerId: customerIdSchema }))
  .action(async ({ parsedInput, ctx }) => {
    const data = await customerDataExport(ctx.tx, parsedInput.customerId);
    if (data === null) failWith({ code: "customer_not_found" });
    ctx.recordChange({ entityId: parsedInput.customerId, before: null, after: { exported: true } });
    return { json: JSON.stringify(data, null, 2) };
  });
