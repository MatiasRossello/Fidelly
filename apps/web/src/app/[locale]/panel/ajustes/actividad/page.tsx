import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@fidelly/ui/components/native-select";
import { History } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { BackLink } from "@/components/panel/back-link";
import { EmptyState } from "@/components/panel/empty-state";
import { Link } from "@/i18n/navigation";
import { auditChanges } from "@/lib/audit-diff";
import { paths } from "@/lib/paths";
import { PANEL_TIMEZONE, startOfNextZonedDay, startOfZonedDay } from "@/lib/zoned-time";
import { requireOwner } from "@/server/auth/guards";
import { loadAuditLog } from "@/server/panel-data";

const entities = ["business", "branch", "program", "card", "customer", "tag", "campaign"] as const;
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(value)));

/** Query string of the page: anything malformed is ignored, never an error. */
const filtersSchema = z.object({
  entidad: z.enum(entities).optional().catch(undefined),
  desde: day.optional().catch(undefined),
  hasta: day.optional().catch(undefined),
  antes: z.coerce.number().int().positive().optional().catch(undefined),
});

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations("activity");
  return { title: t("title") };
}

export default async function ActivityPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const filters = filtersSchema.parse(await searchParams);
  const page = await loadAuditLog(owner, {
    entity: filters.entidad,
    from: filters.desde ? startOfZonedDay(filters.desde, PANEL_TIMEZONE) : undefined,
    to: filters.hasta ? startOfNextZonedDay(filters.hasta, PANEL_TIMEZONE) : undefined,
    before: filters.antes,
  });
  const t = await getTranslations("activity");
  const settings = await getTranslations("sections.settings");
  const format = await getFormatter();
  const query = (extra: Record<string, string>) =>
    new URLSearchParams({
      ...(filters.entidad ? { entidad: filters.entidad } : {}),
      ...(filters.desde ? { desde: filters.desde } : {}),
      ...(filters.hasta ? { hasta: filters.hasta } : {}),
      ...extra,
    }).toString();
  const actionLabel = (action: string) =>
    t.has(`actions.${action}`) ? t(`actions.${action}`) : action;

  return (
    <div className="grid gap-6">
      <BackLink href={paths.settings}>{settings("title")}</BackLink>
      <h1 className="text-3xl">{t("title")}</h1>
      <p className="text-muted-foreground">{t("intro")}</p>

      <form
        method="get"
        className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-4 sm:items-end"
      >
        <div className="grid gap-1.5">
          <Label htmlFor="activity-entity">{t("filters.entity")}</Label>
          <NativeSelect
            id="activity-entity"
            name="entidad"
            defaultValue={filters.entidad ?? ""}
            className="w-full [&_select]:h-11 [&_select]:text-base"
          >
            <NativeSelectOption value="">{t("filters.all")}</NativeSelectOption>
            {entities.map((entity) => (
              <NativeSelectOption key={entity} value={entity}>
                {t(`entities.${entity}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="activity-from">{t("filters.from")}</Label>
          <input
            id="activity-from"
            name="desde"
            type="date"
            defaultValue={filters.desde}
            className="h-11 rounded-lg border border-input bg-transparent px-2.5 text-base"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="activity-to">{t("filters.to")}</Label>
          <input
            id="activity-to"
            name="hasta"
            type="date"
            defaultValue={filters.hasta}
            className="h-11 rounded-lg border border-input bg-transparent px-2.5 text-base"
          />
        </div>
        <Button type="submit" className="h-11">
          {t("filters.apply")}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">{t("timezoneNote")}</p>

      {page.entries.length === 0 ? (
        <EmptyState icon={History} title={t("emptyTitle")}>
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <ol className="grid gap-3">
          {page.entries.map((entry) => {
            const changes = auditChanges(entry.before, entry.after);
            return (
              <li
                key={entry.id}
                className="grid gap-2 rounded-2xl border border-border bg-surface px-5 py-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">{actionLabel(entry.action)}</span>
                  <time
                    dateTime={entry.createdAt.toISOString()}
                    className="text-sm text-muted-foreground"
                  >
                    {format.dateTime(entry.createdAt, {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: PANEL_TIMEZONE,
                    })}
                  </time>
                </div>
                {changes.length > 0 ? (
                  <details className="text-sm">
                    <summary className="min-h-11 cursor-pointer content-center font-medium text-primary">
                      {t("changes", { count: changes.length })}
                    </summary>
                    <table className="mt-2 w-full table-fixed border-collapse text-left">
                      <caption className="sr-only">{t("changesCaption")}</caption>
                      <thead>
                        <tr className="border-b border-border">
                          <th scope="col" className="w-1/3 py-1 pr-2 font-medium">
                            {t("field")}
                          </th>
                          <th scope="col" className="py-1 pr-2 font-medium">
                            {t("before")}
                          </th>
                          <th scope="col" className="py-1 font-medium">
                            {t("after")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {changes.map((change) => (
                          <tr key={change.field} className="border-b border-border/60 align-top">
                            <th
                              scope="row"
                              className="py-1 pr-2 font-mono text-xs font-normal break-all"
                            >
                              {change.field}
                            </th>
                            <td className="py-1 pr-2 font-mono text-xs break-all">
                              {change.before}
                            </td>
                            <td className="py-1 font-mono text-xs break-all">{change.after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <nav aria-label={t("pagination")} className="flex flex-wrap gap-3">
        {filters.antes ? (
          <Button asChild variant="outline">
            <Link href={`${paths.activity}?${query({})}`}>{t("newest")}</Link>
          </Button>
        ) : null}
        {page.nextCursor ? (
          <Button asChild variant="outline">
            <Link href={`${paths.activity}?${query({ antes: String(page.nextCursor) })}`}>
              {t("older")}
            </Link>
          </Button>
        ) : null}
      </nav>
    </div>
  );
}
