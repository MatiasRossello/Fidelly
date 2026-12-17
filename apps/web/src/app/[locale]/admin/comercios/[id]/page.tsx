import { businessIdSchema } from "@fidelly/domain";
import { ArrowLeft, MapPin } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AuditList } from "@/components/admin/audit-list";
import { BusinessStatusBadge } from "@/components/admin/business-status-badge";
import { BusinessStatusControl } from "@/components/admin/business-status-control";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";
import { requirePlatformAdmin } from "@/server/auth/guards";
import { readAsPlatformAdmin } from "@/server/platform-admin";

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata() {
  const t = await getTranslations("admin.business");
  return { title: t("title") };
}

/**
 * Superadmin → one business: status, branches and recent activity. There is no "sign in as":
 * the superadmin sees counts and the audit trail, never the business's customers (Fase 6).
 */
export default async function AdminBusinessPage({ params }: Props) {
  const { claims } = await requirePlatformAdmin();
  const id = businessIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const [business, activity] = await readAsPlatformAdmin(claims, (platform) =>
    Promise.all([
      platform.findBusiness(id.data),
      platform.listAuditLog({ businessId: id.data, action: null, beforeId: null, limit: 10 }),
    ]),
  );
  if (!business) notFound();
  const t = await getTranslations("admin.business");
  const categories = await getTranslations("auth.categories");
  const format = await getFormatter();
  const date = (value: Date) =>
    format.dateTime(value, { dateStyle: "medium", timeZone: PANEL_TIMEZONE });

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow={
          <Link
            href={paths.adminBusinesses}
            className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t("back")}
          </Link>
        }
        title={business.name}
        description={t("since", { date: date(business.createdAt) })}
        actions={
          <BusinessStatusControl
            businessId={business.id}
            businessName={business.name}
            status={business.status}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <BusinessStatusBadge status={business.status} />
          {business.category ? (
            <span className="text-sm text-muted-foreground">{categories(business.category)}</span>
          ) : null}
        </div>
      </PageHeader>

      <section aria-labelledby="branches-title" className="grid gap-3">
        <h2 id="branches-title" className="text-xl">
          {t("branches", { count: business.branches.length })}
        </h2>
        {business.branches.length === 0 ? (
          <EmptyState icon={MapPin} title={t("noBranchesTitle")}>
            {t("noBranchesBody")}
          </EmptyState>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {business.branches.map((branch) => (
              <li key={branch.id} className="grid gap-1 surface-card px-5 py-4">
                <span className="font-semibold">{branch.name}</span>
                <span className="text-sm text-muted-foreground">
                  {branch.city}, {branch.province}
                </span>
                <span className="text-sm">
                  {branch.hasActiveProgram ? t("activeProgram") : t("noActiveProgram")} ·{" "}
                  {t("cards", { count: branch.cards })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="activity-title" className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="activity-title" className="text-xl">
            {t("recentActivity")}
          </h2>
          <Link
            href={`${paths.adminActivity}?comercio=${business.id}`}
            className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t("allActivity")}
          </Link>
        </div>
        <AuditList entries={activity} showBusiness={false} />
      </section>
    </div>
  );
}
