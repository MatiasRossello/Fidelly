import { Button } from "@fidelly/ui/components/button";
import { Label } from "@fidelly/ui/components/label";
import { History } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { AutoSubmitDates } from "@/components/auto-submit-dates";
import { Choice } from "@/components/choice";
import { EmptyState } from "@/components/panel/empty-state";
import { SettingsHeader } from "@/components/settings/settings-ui";
import { Link } from "@/i18n/navigation";
import { auditChanges } from "@/lib/audit-diff";
import { paths } from "@/lib/paths";
import { PANEL_TIMEZONE, startOfNextZonedDay, startOfZonedDay } from "@/lib/zoned-time";
import { requireOwner } from "@/server/auth/guards";
import { loadAuditLog } from "@/server/panel-data";
import { FilterForm } from "@/components/filter-form";

const entities = ["business", "branch", "program", "card", "customer", "tag", "campaign"] as const;
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(value)));

/** The name of what changed (a program, a branch, a tag), when the audit row carries one. */
function subjectName(values: unknown): string | null {
  if (typeof values !== "object" || values === null || !("name" in values)) return null;
  const { name } = values;
  return typeof name === "string" && name.trim() !== "" ? name : null;
}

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
      <SettingsHeader
        icon={History}
        title={t("title")}
        description={t("intro")}
        backLabel={settings("title")}
      />

      <FilterForm
        resultsId="activity-results"
        className="relative grid gap-4 surface-card p-4 sm:grid-cols-3 sm:items-end"
      >
        <AutoSubmitDates />
        <div className="grid gap-1.5">
          <Label htmlFor="activity-entity">{t("filters.entity")}</Label>
          <Choice
            id="activity-entity"
            name="entidad"
            defaultValue={filters.entidad ?? ""}
            submitOnChange
            options={[
              { value: "", label: t("filters.all") },
              ...entities.map((entity) => ({ value: entity, label: t(`entities.${entity}`) })),
            ]}
          />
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
        {/* The filters apply alone; this keeps Enter working for keyboards. */}
        <button type="submit" className="sr-only">
          {t("filters.apply")}
        </button>
      </FilterForm>
      <p className="text-sm text-muted-foreground">{t("timezoneNote")}</p>

      <div
        id="activity-results"
        className="grid gap-6 transition-opacity duration-150 aria-busy:opacity-50"
      >
        {page.entries.length === 0 ? (
          <EmptyState icon={History} title={t("emptyTitle")}>
            {t("emptyBody")}
          </EmptyState>
        ) : (
          <ol className="divide-y divide-border surface-card">
            {page.entries.map((entry) => {
              const changes = auditChanges(entry.before, entry.after);
              const subject = subjectName(entry.after) ?? subjectName(entry.before);
              return (
                <li key={entry.id} className="grid gap-1 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0">
                      <span className="font-medium">{actionLabel(entry.action)}</span>
                      {subject ? <span className="text-muted-foreground"> · {subject}</span> : null}
                    </span>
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
                      <summary className="min-h-9 w-fit cursor-pointer content-center font-medium text-primary">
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
    </div>
  );
}
