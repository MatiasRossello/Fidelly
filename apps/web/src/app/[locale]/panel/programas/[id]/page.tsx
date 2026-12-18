import { localeSchema } from "@fidelly/domain";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { SignupLinkPanel } from "@/components/branches/signup-link";
import { FormMessage } from "@/components/form";
import { BackLink } from "@/components/panel/back-link";
import { ActivateButton, ProgramActions } from "@/components/programs/program-actions";
import { editorValuesOf } from "@/components/programs/editor-values";
import { ProgramEditor } from "@/components/programs/program-editor";
import { ProgramImages } from "@/components/programs/program-images";
import { StatusBadge } from "@/components/programs/status-badge";
import { assetUrl } from "@/lib/assets";
import { paths, programPrintPath } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { logoStyleOf } from "@/server/logo-style";
import { loadBranch, loadProgram } from "@/server/panel-data";
import { signupLinkOf } from "@/server/signup-link";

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
  const archived = program.status === "archived";
  const t = await getTranslations("programs");
  const signupT = await getTranslations("branches.signup");
  const signup = archived
    ? null
    : await signupLinkOf(owner, program.id, localeSchema.parse(await getLocale()));
  const { business } = owner;
  const logoPath = program.images.logoPath ?? business.logoPath;
  const logoStyle = archived ? null : await logoStyleOf(logoPath);
  return (
    <div className="grid gap-6">
      <BackLink href={paths.programs}>{t("backToList")}</BackLink>
      <header className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <h1 className="text-2xl break-words sm:text-3xl">{program.name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={program.status} />
            {branch?.name ?? t("archivedBranch")}
          </p>
        </div>
        <ProgramActions programId={program.id} name={program.name} status={program.status} />
      </header>
      {created ? <FormMessage tone="success">{t("created")}</FormMessage> : null}
      {archived ? <FormMessage tone="info">{t("archivedNotice")}</FormMessage> : null}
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
        logoStyle={logoStyle}
        images={
          archived ? undefined : (
            <ProgramImages
              programId={program.id}
              logoUrl={program.images.logoPath ? assetUrl(program.images.logoPath) : null}
              coverUrl={program.images.coverPath ? assetUrl(program.images.coverPath) : null}
              disabled={false}
            />
          )
        }
        share={
          signup ? (
            <SignupLinkPanel
              url={signup.url}
              png={signup.png}
              svg={signup.svg}
              fileName={signupT("fileName", { program: program.name })}
              printHref={programPrintPath(program.id)}
              notice={
                program.status === "active" ? undefined : (
                  <div className="grid w-full justify-items-center gap-3 rounded-2xl bg-accent-soft p-4 text-center text-accent-soft-foreground">
                    <p className="text-sm font-medium">{signupT("notActive")}</p>
                    <ActivateButton programId={program.id} name={program.name} />
                  </div>
                )
              }
            />
          ) : undefined
        }
      />
    </div>
  );
}
