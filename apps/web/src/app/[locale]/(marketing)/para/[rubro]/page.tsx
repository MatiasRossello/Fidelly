import { ArrowRight, BellRing, Check, Gift, Repeat2, ScanLine, Trophy } from "lucide-react";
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
import { cn } from "@fidelly/ui/lib/utils";

import { Link } from "@/i18n/navigation";
import {
  industryPath,
  industryPrograms,
  isIndustry,
  stampColumns,
  type Industry,
} from "@/lib/industries";
import { absoluteUrl, publicPageMetadata } from "@/lib/seo";
import { appRoutes, sectionIds } from "@/lib/site";

import { FinalCta } from "../../_components/final-cta";
import { HowItWorks } from "../../_components/how-it-works";
import { IndustriesSection } from "../../_components/industries-section";
import { IndustryIcon, industryIcons } from "../../_components/industry-icon";
import { IndustryStage } from "../../_components/industry-stage";
import { Button } from "../../_components/landing-button";
import { Reveal, StaggerItem, StaggerList } from "../../_components/motion-primitives";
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
  const highlights = ["noApp", "phones", "minutes"] as const;
  return (
    <section
      aria-labelledby="industry-title"
      className="relative overflow-hidden px-4 pt-28 pb-16 sm:px-8 sm:pt-36 sm:pb-24"
    >
      {/* Soft brand light behind the hero */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-32 size-[32rem] rounded-full bg-primary-soft blur-3xl" />
        <div className="absolute top-24 -right-40 size-[28rem] rounded-full bg-accent-soft blur-3xl" />
        <div className="absolute inset-0 [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] opacity-60" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-10">
        <Reveal className="text-center lg:text-left">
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
          <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold shadow-sm sm:text-sm">
            <IndustryIcon industry={industry} className="size-4 text-primary dark:text-accent" />
            {t(`items.${industry}.badge`)}
          </p>
          <h1
            id="industry-title"
            className="mt-6 text-[clamp(2.25rem,9vw,2.75rem)] leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl"
          >
            {t(`items.${industry}.title`)}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-pretty text-muted-foreground sm:text-lg sm:leading-8 lg:mx-0">
            {t(`items.${industry}.subtitle`)}
          </p>
          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Button asChild size="lg" className="group w-full sm:w-auto">
              <Link href={appRoutes.signup}>
                {t("common.ctaButton")}
                <ArrowRight
                  className="size-5 transition-transform motion-safe:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
              <a href={`#${sectionIds.how}`}>{t("common.secondaryCta")}</a>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start">
            {highlights.map((key) => (
              <li key={key} className="inline-flex items-center gap-2">
                <Check className="size-4 text-primary dark:text-accent" aria-hidden="true" />
                {t(`common.highlights.${key}`)}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.15}>
          <IndustryStage industry={industry} />
        </Reveal>
      </div>
    </section>
  );
}

function Benefits({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section
      aria-labelledby="benefits-title"
      className="bg-primary-soft/40 px-4 py-20 sm:px-8 sm:py-28 dark:bg-surface/40"
    >
      <SectionHeading
        id="benefits-title"
        eyebrow={t("common.benefitsEyebrow")}
        title={t("common.benefitsTitle", { name: t(`items.${industry}.name`) })}
      />
      <StaggerList className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-3">
        {BENEFITS.map(({ key, icon: Icon }, index) => (
          <StaggerItem
            key={key}
            spotlight
            className={cn(
              "group rounded-3xl border p-7 shadow-sm transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/10 sm:p-8",
              index === 0
                ? "border-transparent bg-pass text-pass-foreground"
                : "border-border bg-surface",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute -top-4 -right-1 text-8xl leading-none font-extrabold tabular-nums select-none",
                index === 0 ? "text-pass-foreground/10" : "text-primary/10 dark:text-primary/15",
              )}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <span
              className={cn(
                "relative grid size-12 place-items-center rounded-2xl",
                index === 0
                  ? "bg-pass-label text-accent-foreground"
                  : "bg-primary-soft text-primary-soft-foreground",
              )}
            >
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <h3 className="relative mt-6 text-xl font-extrabold">
              {t(`items.${industry}.benefits.${key}.title`)}
            </h3>
            <p
              className={cn(
                "relative mt-3 leading-7",
                index === 0 ? "text-pass-muted" : "text-muted-foreground",
              )}
            >
              {t(`items.${industry}.benefits.${key}.body`)}
            </p>
          </StaggerItem>
        ))}
      </StaggerList>
    </section>
  );
}

function ProgramExample({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  const { stamps, partialAt } = industryPrograms[industry];
  const Icon = industryIcons[industry];
  const facts = [
    {
      key: "stamps",
      icon: Icon,
      label: t("common.exampleStamps"),
      value: t("common.exampleStampsCount", { count: stamps }),
    },
    {
      key: "partial",
      icon: Gift,
      label: t("common.examplePartial", { number: partialAt }),
      value: t(`items.${industry}.example.partial`),
    },
    {
      key: "final",
      icon: Trophy,
      label: t("common.exampleFinal", { number: stamps }),
      value: t(`items.${industry}.example.reward`),
    },
  ];
  return (
    <section aria-labelledby="example-title" className="px-4 py-20 sm:px-8 sm:py-28">
      <SectionHeading
        id="example-title"
        eyebrow={t("common.exampleEyebrow")}
        title={t("common.exampleTitle")}
        subtitle={t("common.exampleSubtitle")}
      />
      <div className="mx-auto mt-14 grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <Reveal from="left">
          <div className="relative overflow-hidden rounded-[2rem] bg-pass p-7 text-pass-foreground shadow-[0_40px_80px_-30px_rgb(36_29_50/0.55)] sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-pass-muted/25 blur-3xl"
            />
            <ol
              aria-label={t("common.exampleTitle")}
              className={cn("relative grid gap-3 sm:gap-4", stampColumns[stamps]?.example)}
            >
              {Array.from({ length: stamps }, (_, index) => {
                const number = index + 1;
                const isPartial = number === partialAt;
                const isFinal = number === stamps;
                const label = isFinal
                  ? t("common.exampleFinal", { number })
                  : isPartial
                    ? t("common.examplePartial", { number })
                    : t("common.exampleStamp", { number });
                return (
                  <li
                    key={number}
                    className={cn(
                      "relative grid aspect-square place-items-center rounded-full text-sm font-extrabold",
                      isFinal || isPartial
                        ? "bg-accent text-accent-foreground shadow-lg shadow-accent/30"
                        : "border-2 border-dashed border-pass-foreground/35 text-pass-foreground/70",
                    )}
                  >
                    {isFinal ? (
                      <Trophy className="size-[45%]" aria-hidden="true" />
                    ) : isPartial ? (
                      <Gift className="size-[45%]" aria-hidden="true" />
                    ) : (
                      <span aria-hidden="true">{number}</span>
                    )}
                    <span className="sr-only">{label}</span>
                  </li>
                );
              })}
            </ol>
            <p className="relative mt-8 text-pass-muted">{t(`items.${industry}.example.note`)}</p>
          </div>
        </Reveal>

        <StaggerList className="grid gap-4">
          {facts.map(({ key, icon: FactIcon, label, value }) => (
            <StaggerItem
              key={key}
              className="flex items-start gap-4 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6"
            >
              <span
                className={cn(
                  "grid size-12 shrink-0 place-items-center rounded-2xl",
                  key === "stamps"
                    ? "bg-primary-soft text-primary-soft-foreground"
                    : "bg-accent-soft text-accent-soft-foreground",
                )}
              >
                <FactIcon className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-[0.1em] text-muted-foreground uppercase">
                  {label}
                </p>
                <p className="mt-1 text-xl font-extrabold">{value}</p>
              </div>
            </StaggerItem>
          ))}
        </StaggerList>
      </div>
    </section>
  );
}

function IndustryFaq({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  return (
    <section
      aria-labelledby="industry-faq-title"
      className="bg-primary-soft/40 px-4 py-24 sm:px-8 sm:py-28 dark:bg-surface/40"
    >
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
        <SectionHeading
          id="industry-faq-title"
          eyebrow={t("common.faqEyebrow")}
          title={t("common.faqTitle")}
          className="lg:mx-0 lg:text-left"
        />
        <Reveal delay={0.1}>
          <Accordion
            type="single"
            collapsible
            className="rounded-3xl border border-border bg-surface px-6 shadow-sm sm:px-8"
          >
            {QUESTIONS.map((key) => (
              <AccordionItem key={key} value={key}>
                <AccordionTrigger>{t(`items.${industry}.faq.${key}.q`)}</AccordionTrigger>
                <AccordionContent>{t(`items.${industry}.faq.${key}.a`)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}
