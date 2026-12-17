import { Button } from "@fidelly/ui/components/button";
import { ChevronRight, Gift, MapPin, Plus, Stamp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/panel/empty-state";
import { sectionMetadata } from "@/components/panel/section-page";
import { ProgramSwatch } from "@/components/programs/program-swatch";
import { StatusBadge } from "@/components/programs/status-badge";
import { Link } from "@/i18n/navigation";
import { paths, programPath } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranches, loadPrograms } from "@/server/panel-data";

export function generateMetadata() {
  return sectionMetadata("programs");
}

const statusOrder = { active: 0, draft: 1, archived: 2 } as const;

/** Programs grouped by branch; each branch has at most one active program. */
export default async function ProgramsPage() {
  const owner = await requireOwner();
  const [branches, programs] = await Promise.all([loadBranches(owner), loadPrograms(owner)]);
  const t = await getTranslations("programs");
  const section = await getTranslations("sections.programs");

  if (branches.length === 0 && programs.length === 0) {
    return (
      <div className="grid gap-6">
        <h1 className="text-3xl">{section("title")}</h1>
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
      </div>
    );
  }

  // Programs of archived branches stay reachable (their cards may still be in progress).
  const activeBranchIds = new Set(branches.map((branch) => branch.id));
  const orphans = programs.filter((program) => !activeBranchIds.has(program.branchId));
  const groups = [
    ...branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      programs: programs.filter((program) => program.branchId === branch.id),
    })),
    ...(orphans.length > 0
      ? [{ id: "archived", name: t("archivedBranchesTitle"), programs: orphans }]
      : []),
  ];

  const newProgram = (
    <Button asChild className="w-fit">
      <Link href={paths.newProgram}>
        <Plus aria-hidden="true" />
        {t("new")}
      </Link>
    </Button>
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">{section("title")}</h1>
        {branches.length > 0 && programs.length > 0 ? newProgram : null}
      </div>
      {programs.length === 0 ? (
        <EmptyState icon={Stamp} title={section("emptyTitle")} action={newProgram}>
          {section("emptyBody")}
        </EmptyState>
      ) : (
        groups.map((group) => {
          const own = [...group.programs].sort(
            (a, b) => statusOrder[a.status] - statusOrder[b.status],
          );
          return (
            <section key={group.id} aria-labelledby={`branch-${group.id}`} className="grid gap-3">
              <h2 id={`branch-${group.id}`} className="flex items-center gap-2 text-xl">
                <MapPin aria-hidden="true" className="size-5 text-primary" />
                {group.name}
              </h2>
              {own.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-5 py-4 text-sm text-muted-foreground">
                  {t("branchWithoutPrograms")}
                </p>
              ) : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {own.map((program) => (
                    <li key={program.id}>
                      <Link
                        href={programPath(program.id)}
                        className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-surface p-4 transition-[border-color,box-shadow] hover:border-primary hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none"
                      >
                        <ProgramSwatch
                          backgroundColor={program.design.backgroundColor}
                          icon={program.design.stampIcon}
                        />
                        <span className="grid min-w-0 flex-1 gap-1.5">
                          <span className="flex items-start justify-between gap-2">
                            <span className="font-semibold">{program.name}</span>
                            <StatusBadge status={program.status} />
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {t("summary", {
                              stamps: program.stampsRequired,
                              reward: program.rewardDescription,
                            })}
                          </span>
                          {program.milestones.length > 0 ? (
                            <span className="flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-soft-foreground">
                              <Gift aria-hidden="true" className="size-3.5" />
                              {t("milestonesCount", { count: program.milestones.length })}
                            </span>
                          ) : null}
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
