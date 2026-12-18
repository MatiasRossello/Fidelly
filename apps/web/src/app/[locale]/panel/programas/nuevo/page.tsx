import { DEFAULT_MIN_MINUTES_BETWEEN_STAMPS, type ProgramDetails } from "@fidelly/domain";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/panel/back-link";
import { editorValuesOf } from "@/components/programs/editor-values";
import { ProgramEditor } from "@/components/programs/program-editor";
import { assetUrl } from "@/lib/assets";
import { paths, withLocale } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { logoStyleOf } from "@/server/logo-style";
import { loadBranches } from "@/server/panel-data";

interface Props {
  readonly searchParams: Promise<{ sucursal?: string }>;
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
  const requested = (await searchParams).sucursal;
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
        coverUrl={null}
        readOnly={false}
        logoStyle={logoStyle}
      />
    </div>
  );
}
