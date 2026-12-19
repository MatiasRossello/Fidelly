import { businessStatuses } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { Building2, Search } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { BusinessStatusBadge } from "@/components/admin/business-status-badge";
import { Choice } from "@/components/choice";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { adminBusinessPath, paths } from "@/lib/paths";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";
import { requirePlatformAdmin } from "@/server/auth/guards";
import { readAsPlatformAdmin } from "@/server/platform-admin";
import { FilterForm } from "@/components/filter-form";

const PAGE_SIZE = 25;

/** Query string of the page: anything malformed is ignored, never an error. */
const filtersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  estado: z.enum(businessStatuses).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
});

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations("admin.businesses");
  return { title: t("title") };
}

/** Superadmin → Comercios: every business with its branches and cards (Fase 6). */
export default async function AdminBusinessesPage({ searchParams }: Props) {
  const { claims } = await requirePlatformAdmin();
  const filters = filtersSchema.parse(await searchParams);
  const page = filters.pagina ?? 1;
  const result = await readAsPlatformAdmin(claims, (platform) =>
    platform.listBusinesses({
      search: filters.q || null,
      status: filters.estado ?? null,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
  );
  const t = await getTranslations("admin.businesses");
  const categories = await getTranslations("auth.categories");
  const format = await getFormatter();
  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const query = (pagina: number) =>
    new URLSearchParams({
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.estado ? { estado: filters.estado } : {}),
      pagina: String(pagina),
    }).toString();

  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} description={t("description")} />

      <FilterForm
        resultsId="admin-business-results"
        role="search"
        className="grid gap-4 surface-card p-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end"
      >
        <div className="grid gap-1.5">
          <Label htmlFor="admin-search">{t("search")}</Label>
          <Input id="admin-search" name="q" type="search" defaultValue={filters.q} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="admin-status">{t("status")}</Label>
          <Choice
            id="admin-status"
            name="estado"
            defaultValue={filters.estado ?? ""}
            options={[
              { value: "", label: t("allStatuses") },
              ...businessStatuses.map((status) => ({
                value: status,
                label: t(`statuses.${status}`),
              })),
            ]}
          />
        </div>
        <Button type="submit">
          <Search aria-hidden="true" />
          {t("apply")}
        </Button>
      </FilterForm>

      <div
        id="admin-business-results"
        className="grid gap-6 transition-opacity duration-150 aria-busy:opacity-50"
      >
        <p role="status" className="text-sm text-muted-foreground">
          {t("count", { count: result.total })}
        </p>

        {result.rows.length === 0 ? (
          <EmptyState icon={Building2} title={t("emptyTitle")}>
            {t("emptyBody")}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto surface-card">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">{t("caption")}</caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("columns.name")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("columns.status")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    {t("columns.branches")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    {t("columns.cards")}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {t("columns.createdAt")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((business) => (
                  <tr
                    key={business.id}
                    className="border-b border-border/60 last:border-0 hover:bg-primary-soft/30"
                  >
                    <th scope="row" className="px-4 py-3 font-semibold">
                      <Link
                        href={adminBusinessPath(business.id)}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {business.name}
                      </Link>
                      {business.category ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {categories(business.category)}
                        </span>
                      ) : null}
                    </th>
                    <td className="px-4 py-3">
                      <BusinessStatusBadge status={business.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {format.number(business.branches)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {format.number(business.cards)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      <time dateTime={business.createdAt.toISOString()}>
                        {format.dateTime(business.createdAt, {
                          dateStyle: "medium",
                          timeZone: PANEL_TIMEZONE,
                        })}
                      </time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <nav aria-label={t("pagination")} className="flex flex-wrap items-center gap-3">
            {page > 1 ? (
              <Button asChild variant="outline">
                <Link href={`${paths.adminBusinesses}?${query(page - 1)}`}>{t("previous")}</Link>
              </Button>
            ) : null}
            <span className="text-sm text-muted-foreground">{t("page", { page, pages })}</span>
            {page < pages ? (
              <Button asChild variant="outline">
                <Link href={`${paths.adminBusinesses}?${query(page + 1)}`}>{t("next")}</Link>
              </Button>
            ) : null}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
