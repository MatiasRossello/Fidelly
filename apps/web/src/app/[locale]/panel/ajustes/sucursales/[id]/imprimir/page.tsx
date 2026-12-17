import { localeSchema } from "@fidelly/domain";
import { Download, Palette, Printer, Ruler } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/branches/print-button";
import {
  posterFormats,
  posterInks,
  type PosterFormat,
  type PosterInk,
} from "@/components/branches/poster-options";
import { SignupPoster } from "@/components/branches/signup-poster";
import { FormMessage } from "@/components/form";
import { BackLink } from "@/components/panel/back-link";
import { PageHeader } from "@/components/panel/page-header";
import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/assets";
import { branchPath, branchPrintPath } from "@/lib/paths";
import { requireOwner } from "@/server/auth/guards";
import { loadBranch, loadPrograms } from "@/server/panel-data";
import { signupLinkOf } from "@/server/signup-link";

interface Props {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations("branches.signup");
  return { title: t("printTitle") };
}

function pick<T extends string>(options: readonly T[], raw: unknown, fallback: T): T {
  return options.find((option) => option === raw) ?? fallback;
}

/** A row of choices as links: the URL keeps the poster's format and ink. */
function Segmented<T extends string>({
  label,
  icon: Icon,
  options,
  current,
  hrefOf,
  labelOf,
}: {
  readonly label: string;
  readonly icon: typeof Ruler;
  readonly options: readonly T[];
  readonly current: T;
  readonly hrefOf: (value: T) => string;
  readonly labelOf: (value: T) => string;
}) {
  return (
    <div className="grid gap-1.5">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
        {label}
      </p>
      <ul className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
        {options.map((option) => (
          <li key={option}>
            <Link
              href={hrefOf(option)}
              replace
              scroll={false}
              aria-current={option === current ? "true" : undefined}
              className="block rounded-lg px-3.5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-primary-soft/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-[current]:bg-primary aria-[current]:text-primary-foreground"
            >
              {labelOf(option)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Sign-up poster to print or save as PDF and put on the counter (CLAUDE.md §2.7). */
export default async function PrintSignupPage({ params, searchParams }: Props) {
  const owner = await requireOwner();
  const branch = await loadBranch(owner, (await params).id);
  if (!branch) notFound();
  const [signup, programs, query] = await Promise.all([
    signupLinkOf(owner, branch.id, localeSchema.parse(await getLocale())),
    loadPrograms(owner),
    searchParams,
  ]);
  if (!signup) notFound();
  const t = await getTranslations("branches.poster");
  const signupT = await getTranslations("branches.signup");
  const format = pick<PosterFormat>(posterFormats, query.formato, "a4");
  const ink = pick<PosterInk>(posterInks, query.tinta, "color");
  const program = programs.find(
    (candidate) => candidate.branchId === branch.id && candidate.status === "active",
  );
  const hrefOf = (next: { formato?: PosterFormat; tinta?: PosterInk }) =>
    `${branchPrintPath(branch.id)}?${new URLSearchParams({
      formato: next.formato ?? format,
      tinta: next.tinta ?? ink,
    }).toString()}`;

  return (
    <div className="grid gap-6 print:block">
      <div className="grid gap-6 print:hidden">
        <BackLink href={branchPath(branch.id)}>{branch.name}</BackLink>
        <PageHeader title={signupT("printTitle")} description={t("intro")} />
        {program ? null : <FormMessage tone="warning">{t("noProgram")}</FormMessage>}
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <Segmented
            label={t("format")}
            icon={Ruler}
            options={posterFormats}
            current={format}
            hrefOf={(value) => hrefOf({ formato: value })}
            labelOf={(value) => t(`formats.${value}`)}
          />
          <Segmented
            label={t("ink")}
            icon={Palette}
            options={posterInks}
            current={ink}
            hrefOf={(value) => hrefOf({ tinta: value })}
            labelOf={(value) => t(`inks.${value}`)}
          />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <a
              href={signup.png}
              download={`${signupT("fileName", { branch: branch.name })}.png`}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold hover:bg-primary-soft/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Download aria-hidden="true" className="size-4" />
              {t("downloadQr")}
            </a>
            <PrintButton icon={<Printer aria-hidden="true" />} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t("pdfHint")}</p>
      </div>
      <SignupPoster
        format={format}
        ink={ink}
        data={{
          businessName: owner.business.name,
          branchName: branch.name,
          logoUrl: owner.business.logoPath ? assetUrl(owner.business.logoPath) : null,
          brandPrimary: owner.business.brandPrimary,
          program: program
            ? { stampsRequired: program.stampsRequired, reward: program.rewardDescription }
            : null,
          qrPng: signup.png,
          url: signup.url,
        }}
      />
    </div>
  );
}
