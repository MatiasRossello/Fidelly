import { retryableJobs } from "@fidelly/domain";
import { CircleCheck } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { RetryFailureButton } from "@/components/admin/retry-failure-button";
import { EmptyState } from "@/components/panel/empty-state";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { adminBusinessPath, paths } from "@/lib/paths";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";
import { requirePlatformAdmin } from "@/server/auth/guards";
import { readAsPlatformAdmin } from "@/server/platform-admin";

const filtersSchema = z.object({
  resueltos: z.literal("1").optional().catch(undefined),
});

interface Props {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations("admin.failures");
  return { title: t("title") };
}

/**
 * Superadmin → Fallos: background jobs that ran out of retries (CLAUDE.md §4.3), with a manual
 * retry. Resolved ones stay listed apart.
 */
export default async function AdminFailuresPage({ searchParams }: Props) {
  const { claims } = await requirePlatformAdmin();
  const resolved = filtersSchema.parse(await searchParams).resueltos === "1";
  const failures = await readAsPlatformAdmin(claims, (platform) =>
    platform.listJobFailures({ resolved, limit: 100 }),
  );
  const t = await getTranslations("admin.failures");
  const format = await getFormatter();
  const retryable = (job: string) => (retryableJobs as readonly string[]).includes(job);
  const jobLabel = (job: string) => {
    const key = `jobs.${job.replace("/", "-")}`;
    return t.has(key) ? t(key) : job;
  };

  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} description={t("description")} />

      <nav aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
        {[false, true].map((value) => (
          <Link
            key={String(value)}
            href={value ? `${paths.adminFailures}?resueltos=1` : paths.adminFailures}
            aria-current={value === resolved ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${
              value === resolved
                ? "bg-primary text-primary-foreground"
                : "bg-surface text-muted-foreground shadow-card hover:text-foreground"
            }`}
          >
            {value ? t("resolved") : t("open")}
          </Link>
        ))}
      </nav>

      {failures.length === 0 ? (
        <EmptyState icon={CircleCheck} title={resolved ? t("emptyResolvedTitle") : t("emptyTitle")}>
          {resolved ? t("emptyResolvedBody") : t("emptyBody")}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {failures.map((failure) => (
            <li key={failure.id} className="grid gap-3 surface-card px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{jobLabel(failure.job)}</span>
                <time
                  dateTime={failure.failedAt.toISOString()}
                  className="text-sm text-muted-foreground"
                >
                  {format.dateTime(failure.failedAt, {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: PANEL_TIMEZONE,
                  })}
                </time>
              </div>
              <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted-foreground">{t("business")}</dt>
                <dd>
                  {failure.businessId ? (
                    <Link
                      href={adminBusinessPath(failure.businessId)}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {failure.businessName ?? t("unknownBusiness")}
                    </Link>
                  ) : (
                    t("noBusiness")
                  )}
                </dd>
                <dt className="text-muted-foreground">{t("attempts")}</dt>
                <dd className="tabular-nums">{format.number(failure.attempts)}</dd>
                <dt className="text-muted-foreground">{t("error")}</dt>
                <dd className="font-mono text-xs break-all">{failure.error}</dd>
              </dl>
              {resolved ? (
                failure.resolvedAt ? (
                  <p className="text-sm text-muted-foreground">
                    {t("resolvedAt", {
                      date: format.dateTime(failure.resolvedAt, {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: PANEL_TIMEZONE,
                      }),
                    })}
                  </p>
                ) : null
              ) : retryable(failure.job) && failure.payload !== null ? (
                <RetryFailureButton
                  failureId={failure.id}
                  label={`${jobLabel(failure.job)} ${failure.businessName ?? ""}`.trim()}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t("notRetryable")}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
