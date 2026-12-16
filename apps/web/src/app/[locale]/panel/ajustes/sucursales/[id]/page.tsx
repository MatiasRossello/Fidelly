import { localeSchema } from "@fidelly/domain";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArchiveBranch } from "@/components/branches/archive-branch";
import { BranchForm } from "@/components/branches/branch-form";
import { valuesOf } from "@/components/branches/branch-values";
import { LocationMap } from "@/components/branches/location-map";
import { SignupLinkPanel } from "@/components/branches/signup-link";
import { BackLink } from "@/components/panel/back-link";
import { FormMessage } from "@/components/form";
import { branchPrintPath, paths } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranch } from "@/server/panel-data";
import { signupLinkOf } from "@/server/signup-link";

interface Props {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{ creada?: string }>;
}

export async function generateMetadata() {
  const t = await getTranslations("branches");
  return { title: t("detailTitle") };
}

export default async function BranchPage({ params, searchParams }: Props) {
  const owner = await requireOwner();
  const branch = await loadBranch(owner, (await params).id);
  if (!branch) notFound();
  const created = (await searchParams).creada === "1";
  const t = await getTranslations("branches");
  const signup = await signupLinkOf(owner, branch.id, localeSchema.parse(await getLocale()));
  return (
    <div className="grid gap-6">
      <BackLink href={paths.branches}>{t("title")}</BackLink>
      <h1 className="text-3xl">{branch.name}</h1>
      {created ? <FormMessage tone="success">{t("created")}</FormMessage> : null}
      {signup ? (
        <section
          aria-labelledby="signup-title"
          className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
        >
          <h2 id="signup-title" className="text-xl">
            {t("signup.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("signup.intro")}</p>
          <SignupLinkPanel
            url={signup.url}
            png={signup.png}
            svg={signup.svg}
            fileName={t("signup.fileName", { branch: branch.name })}
            printHref={branchPrintPath(branch.id)}
          />
        </section>
      ) : null}
      <section
        aria-labelledby="location-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="location-title" className="text-xl">
          {t("map.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("map.intro")}</p>
        <LocationMap
          key={branch.id}
          branchId={branch.id}
          address={branch.address}
          confirmed={
            branch.location
              ? { latitude: branch.location.latitude, longitude: branch.location.longitude }
              : null
          }
        />
      </section>
      <section
        aria-labelledby="details-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="details-title" className="text-xl">
          {t("form.detailsSection")}
        </h2>
        <BranchForm key={branch.id} branchId={branch.id} initial={valuesOf(branch)} />
      </section>
      <section
        aria-labelledby="archive-title"
        className="grid gap-3 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 id="archive-title" className="text-xl">
          {t("archive.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("archive.body")}</p>
        <ArchiveBranch branchId={branch.id} name={branch.name} />
      </section>
    </div>
  );
}
