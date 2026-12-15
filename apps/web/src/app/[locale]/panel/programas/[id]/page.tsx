import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { FormMessage } from "@/components/form";
import { BackLink } from "@/components/panel/back-link";
import { ProgramActions } from "@/components/programs/program-actions";
import { editorValuesOf } from "@/components/programs/editor-values";
import { ProgramEditor } from "@/components/programs/program-editor";
import { ProgramImages } from "@/components/programs/program-images";
import { StatusBadge } from "@/components/programs/status-badge";
import { assetUrl } from "@/lib/assets";
import { paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranch, loadProgram } from "@/server/panel-data";

interface Props {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{ creado?: string }>;
}

export async function generateMetadata() {
  const t = await getTranslations("programs");
  return { title: t("detailTitle") };
}

export default async function ProgramPage({ params, searchParams }: Props) {
  const owner = await requireOwner();
  const program = await loadProgram(owner, (await params).id);
  if (!program) notFound();
  const branch = await loadBranch(owner, program.branchId);
  const created = (await searchParams).creado === "1";
  const t = await getTranslations("programs");
  const { business } = owner;
  const archived = program.status === "archived";
  const logoPath = program.images.logoPath ?? business.logoPath;
  return (
    <div className="grid gap-6">
      <BackLink href={paths.programs}>{t("backToList")}</BackLink>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl">{program.name}</h1>
        <StatusBadge status={program.status} />
      </div>
      <p className="text-muted-foreground">
        {t("branchLine", { branch: branch?.name ?? t("archivedBranch") })}
      </p>
      {created ? <FormMessage tone="success">{t("created")}</FormMessage> : null}
      {archived ? <FormMessage tone="info">{t("archivedNotice")}</FormMessage> : null}
      <ProgramActions programId={program.id} name={program.name} status={program.status} />
      <section
        aria-labelledby="images-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="images-title" className="text-xl">
          {t("images.title")}
        </h2>
        <ProgramImages
          programId={program.id}
          logoUrl={program.images.logoPath ? assetUrl(program.images.logoPath) : null}
          coverUrl={program.images.coverPath ? assetUrl(program.images.coverPath) : null}
          disabled={archived}
        />
      </section>
      <section className="rounded-2xl border border-border bg-surface p-6">
        <ProgramEditor
          key={`${program.id}-${program.status}`}
          programId={program.id}
          branches={[
            {
              id: program.branchId,
              name: branch?.name ?? "",
              locationConfirmed: branch?.location != null,
            },
          ]}
          initialBranchId={program.branchId}
          initial={editorValuesOf(program)}
          businessName={business.name}
          logoUrl={logoPath ? assetUrl(logoPath) : null}
          coverUrl={program.images.coverPath ? assetUrl(program.images.coverPath) : null}
          readOnly={archived}
        />
      </section>
    </div>
  );
}
