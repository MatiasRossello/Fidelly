import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { MapPin, Megaphone } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { CampaignComposer } from "@/components/campaigns/campaign-composer";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { PANEL_TIMEZONE } from "@/lib/zoned-time";
import { requireOwner } from "@/server/auth/guards";
import { loadBranches, loadCampaigns, loadTags } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("campaigns");
}

/** Campañas (CLAUDE.md §2.5, §7): compose and send, then the history with its reach. */
export default async function CampaignsPage() {
  const owner = await requireOwner();
  const [branches, tags, campaigns] = await Promise.all([
    loadBranches(owner),
    loadTags(owner),
    loadCampaigns(owner),
  ]);
  const t = await getTranslations("campaigns");
  const section = await getTranslations("sections.campaigns");
  const format = await getFormatter();

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-3xl">{section("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>

      {branches.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={t("noBranchesTitle")}
          action={
            <Button asChild>
              <Link href={paths.newBranch}>{t("noBranchesAction")}</Link>
            </Button>
          }
        >
          {t("noBranchesBody")}
        </EmptyState>
      ) : (
        <div className="lg:max-w-2xl">
          <CampaignComposer
            branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))}
            tags={tags.map((tag) => ({ id: tag.id, name: tag.name }))}
          />
        </div>
      )}

      <section aria-labelledby="campaign-history" className="grid gap-4">
        <h2 id="campaign-history" className="text-xl">
          {t("historyTitle")}
        </h2>
        {campaigns.length === 0 ? (
          <EmptyState icon={Megaphone} title={t("historyEmptyTitle")}>
            {t("historyEmptyBody")}
          </EmptyState>
        ) : (
          <ul className="grid gap-3">
            {campaigns.map((campaign) => (
              <li
                key={campaign.id}
                className="grid gap-2 rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    {format.dateTime(campaign.createdAt, {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: PANEL_TIMEZONE,
                    })}
                    {" · "}
                    {campaign.branchName}
                    {campaign.tagName === null ? null : ` · ${campaign.tagName}`}
                  </p>
                  <Badge variant={campaign.status === "sent" ? "secondary" : "outline"}>
                    {campaign.status === "sent" ? t("statusSent") : t("statusSending")}
                  </Badge>
                </div>
                <p>{campaign.message}</p>
                <p className="text-sm text-muted-foreground">
                  {t("delivered", {
                    delivered: campaign.delivered,
                    recipients: campaign.recipients,
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
