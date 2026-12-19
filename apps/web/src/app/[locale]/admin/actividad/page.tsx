import { businessIdSchema } from "@fidelly/domain";
import { Button } from "@fidelly/ui/components/button";
import { Input } from "@fidelly/ui/components/input";
import { Label } from "@fidelly/ui/components/label";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { AuditList } from "@/components/admin/audit-list";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requirePlatformAdmin } from "@/server/auth/guards";
import { readAsPlatformAdmin } from "@/server/platform-admin";
import { FilterForm } from "@/components/filter-form";

const PAGE_SIZE = 30;

/** Query string of the page: anything malformed is ignored, never an error. */
const filtersSchema = z.object({
  comercio: businessIdSchema.optional().catch(undefined),
  accion: z
    .string()
    .regex(/^[a-z]+(\.[a-z-]+)+$/)
    .optional()
    .catch(undefined),
  antes: z.coerce.number().int().positive().optional().catch(undefined),
});

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations("admin.activity");
  return { title: t("title") };
}

/** Superadmin → Actividad: the audit trail of every business and of the superadmins. */
export default async function AdminActivityPage({ searchParams }: Props) {
  const { claims } = await requirePlatformAdmin();
  const filters = filtersSchema.parse(await searchParams);
  const entries = await readAsPlatformAdmin(claims, (platform) =>
    platform.listAuditLog({
      businessId: filters.comercio ?? null,
      action: filters.accion ?? null,
      beforeId: filters.antes ?? null,
      limit: PAGE_SIZE + 1,
    }),
  );
  const shown = entries.slice(0, PAGE_SIZE);
  const older = entries.length > PAGE_SIZE ? shown.at(-1)?.id : undefined;
  const t = await getTranslations("admin.activity");
  const query = (extra: Record<string, string>) =>
    new URLSearchParams({
      ...(filters.comercio ? { comercio: filters.comercio } : {}),
      ...(filters.accion ? { accion: filters.accion } : {}),
      ...extra,
    }).toString();

  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} description={t("description")} />

      <FilterForm
        resultsId="admin-activity-results"
        className="grid gap-4 surface-card p-4 sm:grid-cols-[1fr_auto] sm:items-end"
      >
        {filters.comercio ? <input type="hidden" name="comercio" value={filters.comercio} /> : null}
        <div className="grid gap-1.5">
          <Label htmlFor="admin-action">{t("action")}</Label>
          <Input
            id="admin-action"
            name="accion"
            defaultValue={filters.accion}
            placeholder={t("actionPlaceholder")}
            aria-describedby="admin-action-hint"
          />
          <p id="admin-action-hint" className="text-sm text-muted-foreground">
            {t("actionHint")}
          </p>
        </div>
        <Button type="submit">{t("apply")}</Button>
      </FilterForm>
      <div
        id="admin-activity-results"
        className="grid gap-6 transition-opacity duration-150 aria-busy:opacity-50"
      >
        {filters.comercio ? (
          <p className="text-sm">
            {t("filteredByBusiness")}{" "}
            <Link
              href={`${paths.adminActivity}?${new URLSearchParams(filters.accion ? { accion: filters.accion } : {}).toString()}`}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t("clearBusiness")}
            </Link>
          </p>
        ) : null}

        <AuditList entries={shown} showBusiness />

        <nav aria-label={t("pagination")} className="flex flex-wrap gap-3">
          {filters.antes ? (
            <Button asChild variant="outline">
              <Link href={`${paths.adminActivity}?${query({})}`}>{t("newest")}</Link>
            </Button>
          ) : null}
          {older ? (
            <Button asChild variant="outline">
              <Link href={`${paths.adminActivity}?${query({ antes: String(older) })}`}>
                {t("older")}
              </Link>
            </Button>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
