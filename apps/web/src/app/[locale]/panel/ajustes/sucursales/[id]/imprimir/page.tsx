import { localeSchema } from "@fidelly/domain";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/branches/print-button";
import { BackLink } from "@/components/panel/back-link";
import { branchPath } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranch } from "@/server/panel-data";
import { signupLinkOf } from "@/server/signup-link";

interface Props {
  readonly params: Promise<{ id: string }>;
}

export async function generateMetadata() {
  const t = await getTranslations("branches.signup");
  return { title: t("printTitle") };
}

/** Sign-up QR to print and put on the counter (CLAUDE.md §2.7). */
export default async function PrintSignupPage({ params }: Props) {
  const owner = await requireOwner();
  const branch = await loadBranch(owner, (await params).id);
  if (!branch) notFound();
  const signup = await signupLinkOf(owner, branch.id, localeSchema.parse(await getLocale()));
  if (!signup) notFound();
  const t = await getTranslations("branches.signup");
  return (
    <div className="grid gap-6">
      <div className="print:hidden">
        <BackLink href={branchPath(branch.id)}>{branch.name}</BackLink>
      </div>
      <article className="mx-auto grid max-w-md justify-items-center gap-4 rounded-2xl bg-accent p-8 text-center text-accent-foreground print:bg-transparent">
        <p className="font-heading text-xl font-extrabold">{owner.business.name}</p>
        <h1 className="text-3xl">{t("printHeading")}</h1>
        <p>{t("printBody")}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={signup.png} alt={t("qrAlt")} width={320} height={320} />
        <p className="text-sm">{branch.name}</p>
      </article>
      <div className="flex justify-center">
        <PrintButton />
      </div>
    </div>
  );
}
