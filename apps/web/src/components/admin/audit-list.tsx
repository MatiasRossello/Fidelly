import type { AuditLogRow } from "@fidelly/domain";
import { History } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/panel/empty-state";
import { Link } from "@/i18n/navigation";
import { adminBusinessPath } from "@/lib/paths";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";

/**
 * The global audit trail as the superadmin sees it: what, on which business, by whom (owner or
 * superadmin) and when. The before/after values stay in the database (they may hold personal
 * data of a business); the superadmin needs the "what" and the "when" (CLAUDE.md §2.8).
 */
export async function AuditList({
  entries,
  showBusiness,
}: {
  readonly entries: readonly AuditLogRow[];
  readonly showBusiness: boolean;
}) {
  const t = await getTranslations("admin.activity");
  const actions = await getTranslations("activity");
  const format = await getFormatter();
  const actionLabel = (action: string) =>
    actions.has(`actions.${action}`) ? actions(`actions.${action}`) : action;

  if (entries.length === 0) {
    return (
      <EmptyState icon={History} title={t("emptyTitle")}>
        {t("emptyBody")}
      </EmptyState>
    );
  }
  return (
    <ol className="grid gap-2">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 surface-card px-5 py-3"
        >
          <span className="grid gap-0.5">
            <span className="font-medium">{actionLabel(entry.action)}</span>
            <span className="text-sm text-muted-foreground">
              {t(`actor.${entry.actorKind}`)}
              {showBusiness && entry.businessId ? (
                <>
                  {" · "}
                  <Link
                    href={adminBusinessPath(entry.businessId)}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {entry.businessName ?? t("unknownBusiness")}
                  </Link>
                </>
              ) : null}
            </span>
          </span>
          <time dateTime={entry.createdAt.toISOString()} className="text-sm text-muted-foreground">
            {format.dateTime(entry.createdAt, {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: PANEL_TIMEZONE,
            })}
          </time>
        </li>
      ))}
    </ol>
  );
}
