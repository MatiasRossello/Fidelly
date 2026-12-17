import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { industries, industryPath, type Industry } from "@/lib/industries";

import { IndustryIcon } from "./industry-icon";
import { Reveal } from "./motion-primitives";
import { SectionHeading } from "./section-heading";

/**
 * Links to the page of each business type: internal links that let search engines find them
 * (and visitors see the product in their own trade). `exclude` hides the current page.
 */
export function IndustriesSection({ exclude }: { exclude?: Industry }) {
  const t = useTranslations("Industries");
  const shown = industries.filter((industry) => industry !== exclude);
  return (
    <section aria-labelledby="industries-title" className="px-4 py-24 sm:px-8 sm:py-28">
      {exclude === undefined ? (
        <SectionHeading
          id="industries-title"
          eyebrow={t("section.eyebrow")}
          title={t("section.title")}
          subtitle={t("section.subtitle")}
        />
      ) : (
        <h2
          id="industries-title"
          className="mx-auto max-w-2xl text-center text-3xl font-extrabold tracking-tight text-balance"
        >
          {t("common.otherTitle")}
        </h2>
      )}
      <Reveal delay={0.1}>
        <ul
          className={`mx-auto mt-12 grid gap-4 sm:grid-cols-2 ${
            exclude === undefined ? "max-w-5xl lg:grid-cols-4" : "max-w-4xl lg:grid-cols-3"
          }`}
        >
          {shown.map((industry) => (
            <li key={industry}>
              <Link
                href={industryPath(industry)}
                className="group flex h-full flex-col gap-4 rounded-3xl border border-border bg-surface p-6 shadow-sm transition-colors hover:border-primary/40 hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
                  <IndustryIcon industry={industry} className="size-6" />
                </span>
                <span className="text-lg font-extrabold first-letter:uppercase">
                  {t(`items.${industry}.name`)}
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary dark:text-accent">
                  {t("section.more", { name: t(`items.${industry}.name`) })}
                  <ArrowRight
                    className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
