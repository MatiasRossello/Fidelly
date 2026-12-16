import { z } from "zod";

/** Rows per page of the customers table (CLAUDE.md §7, Clientes). */
export const CUSTOMERS_PAGE_SIZE = 25;
/** The CSV export stops here; past it the owner narrows the filters. */
export const CUSTOMERS_EXPORT_MAX = 10_000;

export const customerSorts = ["newest", "oldest", "name", "stamps"] as const;
export const customerCardFilters = ["any", "in_progress", "reward_available", "none"] as const;
export const customerConsentFilters = ["any", "yes", "no"] as const;

/**
 * Filters of the customers table, read from the page's URL: anything unknown falls back to its
 * default instead of failing, so a stale or edited link still opens the table.
 */
export const customerFiltersSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  branch: z.uuid().optional().catch(undefined),
  tag: z.uuid().optional().catch(undefined),
  card: z.enum(customerCardFilters).catch("any"),
  consent: z.enum(customerConsentFilters).catch("any"),
  sort: z.enum(customerSorts).catch("newest"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type CustomerFilters = z.infer<typeof customerFiltersSchema>;
