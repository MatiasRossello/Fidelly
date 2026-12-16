import { z } from "zod";
import type { TagRepository } from "../ports/tag-repository";
import type { IdGenerator } from "../ports/infrastructure";
import { domainError, type DomainError } from "../shared/errors";
import { tagIdSchema, type BusinessId, type CustomerId, type TagId } from "../shared/ids";
import { err, ok, type Result } from "../shared/result";

export const TAG_NAME_MAX = 30;
export const TAGS_PER_BUSINESS_MAX = 100;

export const tagNameSchema = z.string().trim().normalize().min(1).max(TAG_NAME_MAX);

export interface Tag {
  readonly id: TagId;
  readonly businessId: BusinessId;
  readonly name: string;
}

export type TagError = DomainError<
  "tag_exists" | "tag_not_found" | "customer_not_found" | "too_many_tags" | "invalid_tag"
>;

/** A new tag (CLAUDE.md §2.7). Names are unique per business, whatever the case. */
export async function createTag(
  deps: { readonly tags: TagRepository; readonly ids: IdGenerator },
  input: { readonly businessId: BusinessId; readonly name: string },
): Promise<Result<Tag, TagError>> {
  const name = tagNameSchema.safeParse(input.name);
  if (!name.success) return err(domainError("invalid_tag"));
  const existing = await deps.tags.list(input.businessId);
  if (existing.length >= TAGS_PER_BUSINESS_MAX) return err(domainError("too_many_tags"));
  const lower = name.data.toLocaleLowerCase("es-AR");
  if (existing.some((tag) => tag.name.toLocaleLowerCase("es-AR") === lower)) {
    return err(domainError("tag_exists"));
  }
  const tag: Tag = {
    id: tagIdSchema.parse(deps.ids.uuid()),
    businessId: input.businessId,
    name: name.data,
  };
  await deps.tags.insert(tag);
  return ok(tag);
}

/** Removes the tag and takes it off every customer. */
export async function deleteTag(
  deps: { readonly tags: TagRepository },
  input: { readonly businessId: BusinessId; readonly tagId: TagId },
): Promise<Result<Tag, TagError>> {
  const tag = await deps.tags.find(input.businessId, input.tagId);
  if (tag === null) return err(domainError("tag_not_found"));
  await deps.tags.delete(tag);
  return ok(tag);
}

/** Puts a tag on a customer or takes it off; doing it twice changes nothing. */
export async function setCustomerTag(
  deps: { readonly tags: TagRepository },
  input: {
    readonly businessId: BusinessId;
    readonly customerId: CustomerId;
    readonly tagId: TagId;
    readonly tagged: boolean;
  },
): Promise<Result<{ readonly changed: boolean }, TagError>> {
  const tag = await deps.tags.find(input.businessId, input.tagId);
  if (tag === null) return err(domainError("tag_not_found"));
  const customer = await deps.tags.customerExists(input.businessId, input.customerId);
  if (!customer) return err(domainError("customer_not_found"));
  const changed = input.tagged
    ? await deps.tags.tag(input.businessId, input.customerId, input.tagId)
    : await deps.tags.untag(input.businessId, input.customerId, input.tagId);
  return ok({ changed });
}
