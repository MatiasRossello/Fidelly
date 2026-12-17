import {
  CUSTOMERS_PAGE_SIZE,
  customerCardFilters,
  customerConsentFilters,
  customerFiltersSchema,
  customerSorts,
  type CustomerFilters,
} from "@fidelly/domain";
import { Avatar } from "@fidelly/ui/components/avatar";
import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { Cake, Search, Tag, Users } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ExportCustomers } from "@/components/customers/export-customers";
import { FormMessage } from "@/components/form";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
import { StampProgress } from "@/components/panel/stamp-progress";
import { sectionMetadata } from "@/components/panel/section-page";
import { Link } from "@/i18n/navigation";
import { customerPath, paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranches, loadCustomers, loadTags } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("customers");
}

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The query string for these filters, without defaults (short, shareable links). */
function queryOf(filters: CustomerFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.branch) params.set("branch", filters.branch);
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.card !== "any") params.set("card", filters.card);
  if (filters.consent !== "any") params.set("consent", filters.consent);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `?${query}` : "";
}

function Select({
  id,
  name,
  label,
  value,
  children,
}: {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} name={name} defaultValue={value} className="w-full">
        {children}
      </NativeSelect>
    </div>
  );
}

/**
 * Clientes (CLAUDE.md §7.2): search, filters by branch, tag, card and consent, sorting and
 * pagination done in the database, and the CSV export of what is on screen.
 */
export default async function CustomersPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const params = await searchParams;
  const filters = customerFiltersSchema.parse(params);
  const [page, branches, tags] = await Promise.all([
    loadCustomers(owner, filters),
    loadBranches(owner),
    loadTags(owner),
  ]);
  const t = await getTranslations("customers");
  const section = await getTranslations("sections.customers");
  const format = await getFormatter();
  const pages = Math.max(1, Math.ceil(page.total / CUSTOMERS_PAGE_SIZE));
  const filtered =
    filters.q !== "" ||
    filters.branch !== undefined ||
    filters.tag !== undefined ||
    filters.card !== "any" ||
    filters.consent !== "any";

  return (
    <div className="grid gap-6">
      <PageHeader
        title={section("title")}
        description={t("intro")}
        actions={
          <div className="flex flex-wrap gap-2">
            {/* The birthday benefit is the business's, set in Ajustes → Comercio (ADR 0011). */}
            <Button asChild variant="outline">
              <Link href={`${paths.businessSettings}#cumpleanos`}>
                <Cake aria-hidden="true" />
                {owner.business.birthday.enabled ? t("birthdayOn") : t("birthdayOff")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={paths.tags}>
                <Tag aria-hidden="true" />
                {t("manageTags")}
              </Link>
            </Button>
          </div>
        }
      />

      {params.borrado === "1" ? (
        <div aria-live="polite">
          <FormMessage tone="success">{t("profile.erased")}</FormMessage>
        </div>
      ) : null}

      <form
        role="search"
        method="get"
        className="grid gap-3 surface-card p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="grid gap-1.5 sm:col-span-2 lg:col-span-5">
          <Label htmlFor="customer-search">{t("searchLabel")}</Label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="customer-search"
              name="q"
              type="search"
              defaultValue={filters.q}
              maxLength={100}
              className="pl-10"
            />
          </div>
        </div>
        <Select
          id="filter-branch"
          name="branch"
          label={t("filters.branch")}
          value={filters.branch ?? ""}
        >
          <NativeSelectOption value="">{t("filters.all")}</NativeSelectOption>
          {branches.map((branch) => (
            <NativeSelectOption key={branch.id} value={branch.id}>
              {branch.name}
            </NativeSelectOption>
          ))}
        </Select>
        <Select id="filter-tag" name="tag" label={t("filters.tag")} value={filters.tag ?? ""}>
          <NativeSelectOption value="">{t("filters.all")}</NativeSelectOption>
          {tags.map((tag) => (
            <NativeSelectOption key={tag.id} value={tag.id}>
              {tag.name}
            </NativeSelectOption>
          ))}
        </Select>
        <Select id="filter-card" name="card" label={t("filters.card")} value={filters.card}>
          {customerCardFilters.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {t(`filters.cards.${value}`)}
            </NativeSelectOption>
          ))}
        </Select>
        <Select
          id="filter-consent"
          name="consent"
          label={t("filters.consent")}
          value={filters.consent}
        >
          {customerConsentFilters.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {t(`filters.consents.${value}`)}
            </NativeSelectOption>
          ))}
        </Select>
        <Select id="filter-sort" name="sort" label={t("filters.sort")} value={filters.sort}>
          {customerSorts.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {t(`filters.sorts.${value}`)}
            </NativeSelectOption>
          ))}
        </Select>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit" className="h-11">
            <Search aria-hidden="true" />
            {t("filters.apply")}
          </Button>
          {filtered ? (
            <Button asChild variant="ghost" className="h-11">
              <Link href={paths.customers}>{t("filters.clear")}</Link>
            </Button>
          ) : null}
        </div>
      </form>

      {page.total === 0 ? (
        filtered ? (
          <EmptyState icon={Search} title={t("noResultsTitle")}>
            {filters.q ? t("noResultsBody", { search: filters.q }) : null}
          </EmptyState>
        ) : (
          <EmptyState
            icon={Users}
            title={t("emptyTitle")}
            action={
              <Button asChild>
                <Link href={paths.branches}>{t("emptyAction")}</Link>
              </Button>
            }
          >
            {t("emptyBody")}
          </EmptyState>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("table.caption", { total: page.total })}
            </p>
            <ExportCustomers filters={{ ...filters, page: 1 }} />
          </div>
          <div className="overflow-x-auto surface-card">
            <table className="w-full text-sm">
              <caption className="sr-only">{t("table.caption", { total: page.total })}</caption>
              <thead>
                <tr className="bg-primary-soft/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("table.name")}
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">
                    {t("table.email")}
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">
                    {t("table.branch")}
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium sm:table-cell">
                    {t("table.joined")}
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">
                    {t("table.tags")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t("table.card")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.rows.map((customer) => {
                  const name = `${customer.firstName} ${customer.lastName}`;
                  return (
                    <tr
                      key={customer.id}
                      className="border-t border-border/70 transition-colors hover:bg-primary-soft/40"
                    >
                      <th scope="row" className="px-4 py-3 text-left font-semibold">
                        <span className="flex items-center gap-3">
                          <Avatar name={name} size="sm" />
                          <span className="grid min-w-0">
                            <Link
                              href={customerPath(customer.id)}
                              aria-label={t("table.open", { name })}
                              className="truncate underline-offset-4 hover:text-primary hover:underline"
                            >
                              {name}
                            </Link>
                            <span className="block max-w-52 truncate font-normal text-muted-foreground md:hidden">
                              {customer.email}
                            </span>
                          </span>
                        </span>
                      </th>
                      <td className="hidden max-w-64 truncate px-4 py-3 text-muted-foreground md:table-cell">
                        {customer.email}
                      </td>
                      <td className="hidden px-4 py-3 lg:table-cell">{customer.branchName}</td>
                      <td className="hidden px-4 py-3 whitespace-nowrap sm:table-cell">
                        {format.dateTime(customer.createdAt, { dateStyle: "medium" })}
                      </td>
                      <td className="hidden px-4 py-3 lg:table-cell">
                        <span className="flex flex-wrap gap-1">
                          {customer.tags.map((tag) => (
                            <Badge key={tag} variant="secondary">
                              {tag}
                            </Badge>
                          ))}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {customer.card ? (
                          <span className="flex items-center gap-2">
                            <StampProgress
                              stamps={customer.card.stamps}
                              required={customer.card.stampsRequired}
                              className="hidden w-16 sm:block"
                            />
                            <span className="font-semibold tabular-nums">
                              {t("progress", {
                                stamps: customer.card.stamps,
                                required: customer.card.stampsRequired,
                              })}
                            </span>
                            {customer.card.status === "reward_available" ? (
                              <Badge className="bg-accent text-accent-foreground">
                                {t("reward")}
                              </Badge>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{t("table.noCard")}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pages > 1 ? (
            <nav
              aria-label={t("pagination.label")}
              className="flex items-center justify-between gap-4"
            >
              {filters.page > 1 ? (
                <Button asChild variant="outline">
                  <Link href={`${paths.customers}${queryOf(filters, filters.page - 1)}`}>
                    {t("pagination.previous")}
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted-foreground" aria-current="page">
                {t("pagination.page", { page: filters.page, pages })}
              </span>
              {filters.page < pages ? (
                <Button asChild variant="outline">
                  <Link href={`${paths.customers}${queryOf(filters, filters.page + 1)}`}>
                    {t("pagination.next")}
                  </Link>
                </Button>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
