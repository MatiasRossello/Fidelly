import { ArrowRight, BellRing, Repeat2, ScanLine } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@fidelly/ui/components/accordion";
import type { Locale } from "@fidelly/domain";

import { Link } from "@/i18n/navigation";
import { industryPath, isIndustry, type Industry } from "@/lib/industries";
import { absoluteUrl, publicPageMetadata } from "@/lib/seo";
import { appRoutes } from "@/lib/site";

import { FinalCta } from "../../_components/final-cta";
import { HowItWorks } from "../../_components/how-it-works";
import { IndustriesSection } from "../../_components/industries-section";
import { IndustryIcon } from "../../_components/industry-icon";
import { Button } from "../../_components/landing-button";
import { Reveal } from "../../_components/motion-primitives";
import { Navbar } from "../../_components/navbar";
import { SectionHeading } from "../../_components/section-heading";
import { SiteFooter } from "../../_components/site-footer";
import { faqPageSchema, StructuredData } from "../../_components/structured-data";

type PageProps = { params: Promise<{ locale: Locale; rubro: string }> };

const BENEFITS = [
  { key: "a", icon: Repeat2 },
  { key: "b", icon: ScanLine },
  { key: "c", icon: BellRing },
] as const;
const QUESTIONS = ["a", "b", "c"] as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, rubro } = await params;
  if (!isIndustry(rubro)) return {};
  const t = await getTranslations({ locale, namespace: `Industries.items.${rubro}` });
  return publicPageMetadata({
    locale,
    path: industryPath(rubro),
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function IndustryPage({ params }: PageProps) {
  const { locale, rubro } = await params;
  if (!isIndustry(rubro)) notFound();
  const t = await getTranslations({ locale, namespace: "Industries" });
  const item = (key: string) => t(`items.${rubro}.${key}`);

  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t("breadcrumbHome"),
          item: absoluteUrl(locale, "/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: item("title"),
          item: absoluteUrl(locale, industryPath(rubro)),
        },
      ],
    },
    faqPageSchema(
      QUESTIONS.map((key) => ({ question: item(`faq.${key}.q`), answer: item(`faq.${key}.a`) })),
    ),
  ];

  return (
    <>
      {structured.map((data) => (
        <StructuredData key={data["@type"]} data={data} />
      ))}
      <Navbar />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <IndustryHero industry={rubro} />
        <Benefits industry={rubro} />
        <ProgramExample industry={rubro} />
        <HowItWorks />
        <IndustryFaq industry={rubro} />
        <IndustriesSection exclude={rubro} />
        <FinalCta />
      </main>
      <SiteFooter onHome={false} />
    </>
  );
}

function IndustryHero({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section
      aria-labelledby="industry-title"
      className="px-4 pt-28 pb-16 sm:px-8 sm:pt-40 sm:pb-24"
    >
      <div className="mx-auto max-w-4xl text-center">
        <nav aria-label={t("breadcrumbLabel")} className="text-sm text-muted-foreground">
          <ol className="inline-flex items-center gap-2">
            <li>
              <Link href="/" className="rounded hover:text-foreground">
                {t("breadcrumbHome")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="first-letter:uppercase">
              {t(`items.${industry}.name`)}
            </li>
          </ol>
        </nav>
        <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold shadow-sm sm:text-sm">
          <IndustryIcon industry={industry} className="size-4 text-primary dark:text-accent" />
          {t(`items.${industry}.badge`)}
        </p>
        <h1
          id="industry-title"
          className="mt-6 text-[clamp(2.25rem,9vw,2.75rem)] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl"
        >
          {t(`items.${industry}.title`)}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-pretty text-muted-foreground sm:text-lg sm:leading-8">
          {t(`items.${industry}.subtitle`)}
        </p>
        <div className="mt-9 flex justify-center">
          <Button asChild size="lg" className="group">
            <Link href={appRoutes.signup}>
              {t("common.ctaButton")}
              <ArrowRight
                className="size-5 transition-transform motion-safe:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function Benefits({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section aria-labelledby="benefits-title" className="px-4 py-20 sm:px-8 sm:py-24">
      <SectionHeading
        id="benefits-title"
        eyebrow={t("common.benefitsEyebrow")}
        title={t("common.benefitsTitle", { name: t(`items.${industry}.name`) })}
      />
      <Reveal delay={0.1}>
        <ul className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
          {BENEFITS.map(({ key, icon: Icon }) => (
            <li key={key} className="rounded-3xl border border-border bg-surface p-7 shadow-sm">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-extrabold">
                {t(`items.${industry}.benefits.${key}.title`)}
              </h3>
              <p className="mt-2 leading-7 text-muted-foreground">
                {t(`items.${industry}.benefits.${key}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

function ProgramExample({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section aria-labelledby="example-title" className="px-4 py-20 sm:px-8 sm:py-24">
      <SectionHeading
        id="example-title"
        eyebrow={t("common.exampleEyebrow")}
        title={t("common.exampleTitle")}
      />
      <Reveal delay={0.1}>
        <div className="mx-auto mt-12 max-w-3xl rounded-[2rem] bg-pass p-8 text-pass-foreground shadow-xl sm:p-10">
          <dl className="grid gap-6 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-bold tracking-[0.14em] text-pass-label uppercase">
                {t("common.exampleStamps")}
              </dt>
              <dd className="mt-2 text-5xl font-extrabold">
                {t(`items.${industry}.example.program`)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-bold tracking-[0.14em] text-pass-label uppercase">
                {t("common.exampleReward")}
              </dt>
              <dd className="mt-2 text-2xl font-extrabold">
                {t(`items.${industry}.example.reward`)}
              </dd>
            </div>
          </dl>
          <p className="mt-8 text-pass-muted">{t(`items.${industry}.example.note`)}</p>
        </div>
      </Reveal>
    </section>
  );
}

function IndustryFaq({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section aria-labelledby="industry-faq-title" className="px-4 py-24 sm:px-8 sm:py-28">
      <SectionHeading
        id="industry-faq-title"
        eyebrow={t("common.faqEyebrow")}
        title={t("common.faqTitle")}
      />
      <Reveal delay={0.1}>
        <Accordion
          type="single"
          collapsible
          className="mx-auto mt-12 max-w-2xl rounded-3xl border border-border bg-surface px-6 shadow-sm sm:px-8"
        >
          {QUESTIONS.map((key) => (
            <AccordionItem key={key} value={key}>
              <AccordionTrigger>{t(`items.${industry}.faq.${key}.q`)}</AccordionTrigger>
              <AccordionContent>{t(`items.${industry}.faq.${key}.a`)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Reveal>
    </section>
  );
}
