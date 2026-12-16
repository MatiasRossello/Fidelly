import { Badge } from "@fidelly/ui/components/badge";
import { Button } from "@fidelly/ui/components/button";
import { ChevronRight, MapPin, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BranchesMap } from "@/components/branches/branches-map";
import { BackLink } from "@/components/panel/back-link";
import { EmptyState } from "@/components/panel/empty-state";
import { Link } from "@/i18n/navigation";
import { branchPath, paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranches } from "@/server/panel-data";

export async function generateMetadata() {
  const t = await getTranslations("branches");
  return { title: t("title") };
}

export default async function BranchesPage() {
  const owner = await requireOwner();
  const branches = await loadBranches(owner);
  const t = await getTranslations("branches");
  const settings = await getTranslations("sections.settings");
  const form = await getTranslations("branches.form");
  const addressOf = (branch: (typeof branches)[number]) =>
    `${branch.address.street} ${branch.address.number}, ${branch.address.city}, ${form(`provinces.${branch.address.province}`)}`;
  const onMap = branches.flatMap((branch) =>
    branch.location
      ? [
          {
            id: branch.id,
            name: branch.name,
            address: addressOf(branch),
            latitude: branch.location.latitude,
            longitude: branch.location.longitude,
          },
        ]
      : [],
  );
  const newBranch = (
    <Button asChild className="w-fit">
      <Link href={paths.newBranch}>
        <Plus aria-hidden="true" />
        {t("new")}
      </Link>
    </Button>
  );
  return (
    <div className="grid gap-6">
      <BackLink href={paths.settings}>{settings("title")}</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{t("title")}</h1>
        {branches.length > 0 ? newBranch : null}
      </div>
      {branches.length === 0 ? (
        <EmptyState icon={MapPin} title={t("emptyTitle")} action={newBranch}>
          {t("emptyBody")}
        </EmptyState>
      ) : (
        <>
          <BranchesMap branches={onMap} />
          <ul className="grid gap-3">
            {branches.map((branch) => (
              <li key={branch.id}>
                <Link
                  href={branchPath(branch.id)}
                  className="flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4 transition-colors hover:bg-primary-soft/50"
                >
                  <span className="grid gap-1">
                    <span className="font-medium">{branch.name}</span>
                    <span className="text-sm text-muted-foreground">{addressOf(branch)}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge variant={branch.location ? "default" : "secondary"}>
                      {branch.location ? t("map.confirmed") : t("map.unconfirmed")}
                    </Badge>
                    <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
