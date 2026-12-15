import { getTranslations } from "next-intl/server";
import { BranchForm } from "@/components/branches/branch-form";
import { emptyBranch } from "@/components/branches/branch-values";
import { BackLink } from "@/components/panel/back-link";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";

export async function generateMetadata() {
  const t = await getTranslations("branches");
  return { title: t("new") };
}

export default async function NewBranchPage() {
  await requireOwner();
  const t = await getTranslations("branches");
  return (
    <div className="grid gap-6">
      <BackLink href={paths.branches}>{t("title")}</BackLink>
      <h1 className="text-3xl">{t("new")}</h1>
      <p className="text-muted-foreground">{t("newHint")}</p>
      <section className="rounded-2xl border border-border bg-surface p-6">
        <BranchForm branchId={null} initial={emptyBranch} />
      </section>
    </div>
  );
}
