import type { Tag } from "../customer/tags";
import type { BusinessId, CustomerId, TagId } from "../shared/ids";

/** Tags of a business and the customers that carry them (CLAUDE.md §2.7). */
export interface TagRepository {
  list(businessId: BusinessId): Promise<Tag[]>;
  find(businessId: BusinessId, tagId: TagId): Promise<Tag | null>;
  insert(tag: Tag): Promise<void>;
  delete(tag: Tag): Promise<void>;
  /** True for a customer of the business that has not been erased. */
  customerExists(businessId: BusinessId, customerId: CustomerId): Promise<boolean>;
  /** true when the tag was not there yet. */
  tag(businessId: BusinessId, customerId: CustomerId, tagId: TagId): Promise<boolean>;
  /** true when the tag was there. */
  untag(businessId: BusinessId, customerId: CustomerId, tagId: TagId): Promise<boolean>;
}
