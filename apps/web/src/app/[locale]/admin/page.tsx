import { Button } from "@fidelly/ui/components/button";
import {
  Building2,
  Gift,
  MapPin,
  PauseCircle,
  Smartphone,
  Stamp,
  TriangleAlert,
} from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Stat } from "@/components/insights/summary-cards";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requirePlatformAdmin } from "@/server/auth/guards";
import { readAsPlatformAdmin } from "@/server/platform-admin";

export async function generateMetadata() {
  const t = await getTranslations("admin.summary");
  return { title: t("title") };
}

/** Superadmin → Resumen: platform-wide counts, no personal data (Fase 6). */
export default async function AdminSummaryPage() {
  const { claims } = await requirePlatformAdmin();
  const metrics = await readAsPlatformAdmin(claims, (platform) => platform.metrics());
  const t = await getTranslations("admin.summary");
  const format = await getFormatter();
  const number = (value: number) => format.number(value);

  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label={t("businessesActive")}
          value={number(metrics.businessesActive)}
          icon={Building2}
          tone="primary"
        />
        <Stat
          label={t("businessesSuspended")}
          value={number(metrics.businessesSuspended)}
          icon={PauseCircle}
        />
        <Stat label={t("branches")} value={number(metrics.branches)} icon={MapPin} />
        <Stat
          label={t("cards")}
          value={number(metrics.cardsApple + metrics.cardsGoogle)}
          detail={t("cardsDetail", { apple: metrics.cardsApple, google: metrics.cardsGoogle })}
          icon={Smartphone}
        />
        <Stat label={t("stamps30d")} value={number(metrics.stamps30d)} icon={Stamp} />
        <Stat
          label={t("redemptions30d")}
          value={number(metrics.redemptions30d)}
          icon={Gift}
          tone="reward"
        />
        <Stat
          label={t("openFailures")}
          value={number(metrics.openFailures)}
          icon={TriangleAlert}
          className="col-span-2"
          detail={metrics.openFailures > 0 ? t("openFailuresDetail") : t("noFailures")}
        />
      </dl>
      {metrics.openFailures > 0 ? (
        <div>
          <Button asChild variant="outline">
            <Link href={paths.adminFailures}>{t("seeFailures")}</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
