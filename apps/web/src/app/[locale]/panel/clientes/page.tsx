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
import {
  Cake,
  ChevronDown,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Tag,
  Users,
  X,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Choice, type ChoiceOption } from "@/components/choice";
import { ExportCustomers } from "@/components/customers/export-customers";
import { FormMessage } from "@/components/form";
import { PendingSubmit } from "@/components/pending-submit";
import { EmptyState } from "@/components/panel/empty-state";
import { FilterDisclosure } from "@/components/panel/filter-disclosure";
import { FilterForm } from "@/components/filter-form";
import { PageHeader } from "@/components/panel/page-header";
import { PageMenu } from "@/components/panel/page-menu";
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

function Filter({
  id,
  name,
  label,
  value,
  options,
}: {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly ChoiceOption[];
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Choice id={id} name={name} defaultValue={value} options={options} submitOnChange />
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
  const moreFilters =
    (filters.card !== "any" ? 1 : 0) +
    (filters.consent !== "any" ? 1 : 0) +
    (filters.sort !== "newest" ? 1 : 0);
  const activeFilters =
    (filters.branch !== undefined ? 1 : 0) + (filters.tag !== undefined ? 1 : 0) + moreFilters;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={section("title")}
        description={t("intro")}
        inlineActions
        actions={
          // The birthday benefit is the business's, set in Ajustes → Comercio (ADR 0011).
          <PageMenu
            label={t("moreActions")}
            items={[
              {
                href: `${paths.businessSettings}#cumpleanos`,
                label: owner.business.birthday.enabled ? t("birthdayOn") : t("birthdayOff"),
                icon: <Cake aria-hidden="true" />,
              },
              { href: paths.tags, label: t("manageTags"), icon: <Tag aria-hidden="true" /> },
            ]}
          />
        }
      />

      {params.borrado === "1" ? (
        <div aria-live="polite">
          <FormMessage tone="success">{t("profile.erased")}</FormMessage>
        </div>
      ) : null}

      <FilterForm
        role="search"
        resultsId="customer-results"
        className="grid gap-3 surface-card p-3 sm:p-4"
      >
        <FilterDisclosure
          label={t("filters.title")}
          active={activeFilters}
          search={
            <div className="grid gap-1.5">
              <Label htmlFor="customer-search" className="sr-only md:not-sr-only">
                {t("searchLabel")}
              </Label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="customer-search"
                  name="q"
                  type="search"
                  enterKeyHint="search"
                  defaultValue={filters.q}
                  maxLength={100}
                  placeholder={t("searchPlaceholder")}
                  className="pl-10"
                />
              </div>
            </div>
          }
          quick={
            <>
              <Filter
                id="filter-branch"
                name="branch"
                label={t("filters.branch")}
                value={filters.branch ?? ""}
                options={[
                  { value: "", label: t("filters.all") },
                  ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
                ]}
              />
              <Filter
                id="filter-tag"
                name="tag"
                label={t("filters.tag")}
                value={filters.tag ?? ""}
                options={[
                  { value: "", label: t("filters.all") },
                  ...tags.map((tag) => ({ value: tag.id, label: tag.name })),
                ]}
              />
              <PendingSubmit
                className="col-span-2 h-11 md:col-span-1"
                icon={<Search aria-hidden="true" />}
              >
                {t("filters.apply")}
              </PendingSubmit>
            </>
          }
          more={
            <>
              <details open={moreFilters > 0} className="group">
                <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                  <SlidersHorizontal aria-hidden="true" className="size-4" />
                  {t("filters.more")}
                  {moreFilters > 0 ? (
                    <Badge className="h-5 min-w-5 rounded-full px-1.5">{moreFilters}</Badge>
                  ) : null}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
                  <Filter
                    id="filter-card"
                    name="card"
                    label={t("filters.card")}
                    value={filters.card}
                    options={customerCardFilters.map((value) => ({
                      value,
                      label: t(`filters.cards.${value}`),
                    }))}
                  />
                  <Filter
                    id="filter-consent"
                    name="consent"
                    label={t("filters.consent")}
                    value={filters.consent}
                    options={customerConsentFilters.map((value) => ({
                      value,
                      label: t(`filters.consents.${value}`),
                    }))}
                  />
                  <Filter
                    id="filter-sort"
                    name="sort"
                    label={t("filters.sort")}
                    value={filters.sort}
                    options={customerSorts.map((value) => ({
                      value,
                      label: t(`filters.sorts.${value}`),
                    }))}
                  />
                </div>
              </details>
              {filtered ? (
                <Button asChild variant="ghost" size="sm" className="w-fit">
                  <Link href={paths.customers}>
                    <X aria-hidden="true" />
                    {t("filters.clear")}
                  </Link>
                </Button>
              ) : null}
            </>
          }
        />
      </FilterForm>

      <div
        id="customer-results"
        className="grid gap-6 transition-opacity duration-150 aria-busy:opacity-50"
      >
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-muted-foreground">
                {t("table.caption", { total: page.total })}
              </p>
              <ExportCustomers filters={{ ...filters, page: 1 }} />
            </div>
            {/* Phones: one tappable card per customer instead of the table. */}
            <ul className="grid gap-2 md:hidden">
              {page.rows.map((customer) => {
                const name = `${customer.firstName} ${customer.lastName}`;
                return (
                  <li key={customer.id}>
                    <Link
                      href={customerPath(customer.id)}
                      className="flex items-center gap-3 surface-card p-3.5 transition-colors active:bg-primary-soft/50"
                    >
                      <Avatar name={name} size="sm" />
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="truncate font-semibold">{name}</span>
                        <span className="truncate text-sm text-muted-foreground">
                          {customer.branchName} ·{" "}
                          {format.dateTime(customer.createdAt, { dateStyle: "medium" })}
                        </span>
                        {customer.card ? (
                          <StampProgress
                            stamps={customer.card.stamps}
                            required={customer.card.stampsRequired}
                            className="mt-1.5 w-full"
                          />
                        ) : null}
                      </span>
                      <span className="grid shrink-0 justify-items-end gap-1">
                        {customer.card ? (
                          <span className="text-sm font-bold tabular-nums">
                            {t("progress", {
                              stamps: customer.card.stamps,
                              required: customer.card.stampsRequired,
                            })}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">{t("table.noCard")}</span>
                        )}
                        {customer.card?.status === "reward_available" ? (
                          <Badge className="bg-accent text-accent-foreground">{t("reward")}</Badge>
                        ) : null}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto surface-card md:block">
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
                        className="relative border-t border-border/70 transition-colors hover:bg-primary-soft/40"
                      >
                        <th scope="row" className="min-w-52 px-4 py-3 text-left font-semibold">
                          <span className="flex items-center gap-3">
                            <Avatar name={name} size="sm" />
                            <span className="grid min-w-0">
                              <Link
                                href={customerPath(customer.id)}
                                aria-label={t("table.open", { name })}
                                className="truncate after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                              >
                                {name}
                              </Link>
                              <span className="block max-w-52 truncate font-normal text-muted-foreground md:hidden">
                                {customer.email}
                              </span>
                            </span>
                          </span>
                        </th>
                        <td className="hidden max-w-56 truncate px-4 py-3 text-muted-foreground md:table-cell">
                          {customer.email}
                        </td>
                        <td className="hidden px-4 py-3 whitespace-nowrap lg:table-cell">
                          {customer.branchName}
                        </td>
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
    </div>
  );
}
