import { DEFAULT_MIN_MINUTES_BETWEEN_STAMPS, type ProgramDetails } from "@fidelly/domain";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/panel/back-link";
import { editorValuesOf } from "@/components/programs/editor-values";
import { ProgramEditor } from "@/components/programs/program-editor";
import { ProgramWizard } from "@/components/programs/program-wizard";
import { assetUrl } from "@/lib/assets";
import { paths, withLocale } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { logoStyleOf } from "@/server/logo-style";
import { loadBranches, loadPrograms } from "@/server/panel-data";

interface Props {
  readonly searchParams: Promise<{ sucursal?: string; editor?: string }>;
}

export async function generateMetadata() {
  const t = await getTranslations("programs");
  return { title: t("new") };
}

export default async function NewProgramPage({ searchParams }: Props) {
  const owner = await requireOwner();
  const branches = await loadBranches(owner);
  if (branches.length === 0) redirect(withLocale(owner.locale, paths.programs));
  const t = await getTranslations("programs");
  const query = await searchParams;
  const requested = query.sucursal;
  const initialBranch = branches.find((branch) => branch.id === requested) ?? branches[0];
  const { business } = owner;
  // With a logo, new programs start from its colours ("Del logo", ADR 0014); otherwise from
  // the brand colours (Ajustes → Comercio).
  const logoStyle = await logoStyleOf(business.logoPath);
  const defaults: ProgramDetails = {
    name: "",
    stampsRequired: 10,
    rewardDescription: "",
    milestones: [],
    design: logoStyle
      ? { ...logoStyle, stampIcon: "stamp" }
      : {
          backgroundColor: business.brandPrimary,
          foregroundColor: "#FFFFFF" as ProgramDetails["design"]["foregroundColor"],
          labelColor: business.brandSecondary,
          stampIcon: "stamp",
          gradient: null,
        },
    proximity: { enabled: false, text: "" },
    minMinutesBetweenStamps: DEFAULT_MIN_MINUTES_BETWEEN_STAMPS,
    // A generic text to start from; the owner opens and changes it (ADR 0011).
    terms: t("editor.defaultTerms"),
  };
  if (query.editor !== "completo") {
    // By default a new program is made one question at a time; the full editor stays a link away.
    const programs = await loadPrograms(owner);
    return (
      <ProgramWizard
        branches={branches.map((branch) => ({
          id: branch.id,
          name: branch.name,
          hasActiveProgram: programs.some(
            (program) => program.branchId === branch.id && program.status === "active",
          ),
          locationConfirmed: branch.location !== null,
        }))}
        initialBranchId={initialBranch?.id ?? ""}
        // The wizard starts with one day between stamps: a visit a day is the usual rhythm.
        initial={editorValuesOf({ ...defaults, minMinutesBetweenStamps: 1440 })}
        businessName={business.name}
        logoUrl={business.logoPath ? assetUrl(business.logoPath) : null}
        logoStyle={logoStyle}
      />
    );
  }
  return (
    <div className="grid gap-6">
      <BackLink href={paths.programs}>{t("backToList")}</BackLink>
      <h1 className="text-2xl sm:text-3xl">{t("new")}</h1>
      <ProgramEditor
        programId={null}
        branches={branches.map((branch) => ({
          id: branch.id,
          name: branch.name,
          locationConfirmed: branch.location !== null,
        }))}
        initialBranchId={initialBranch?.id ?? ""}
        initial={editorValuesOf(defaults)}
        businessName={business.name}
        logoUrl={business.logoPath ? assetUrl(business.logoPath) : null}
        readOnly={false}
        logoStyle={logoStyle}
      />
    </div>
  );
}
