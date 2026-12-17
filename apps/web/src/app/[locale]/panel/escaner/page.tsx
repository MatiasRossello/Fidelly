import { Button } from "@fidelly/ui/components/button";
import { MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { Scanner } from "@/components/scanner/scanner";
import { Link } from "@/i18n/navigation";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranches } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("scanner");
}

/** The counter (CLAUDE.md §7, Escáner): camera or typed code, then stamp or redeem. */
export default async function ScannerPage() {
  const owner = await requireOwner();
  const branches = await loadBranches(owner);
  const t = await getTranslations("scanner");
  const section = await getTranslations("sections.scanner");

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="text-2xl sm:text-3xl">{section("title")}</h1>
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
        <Scanner branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))} />
      )}
    </div>
  );
}
