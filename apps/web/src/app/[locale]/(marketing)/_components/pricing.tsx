import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "./landing-button";

import { Link } from "@/i18n/navigation";
import { appRoutes, sectionIds, socialLinks } from "@/lib/site";

import { Reveal } from "./motion-primitives";
import { SectionHeading } from "./section-heading";

const INCLUDES = ["unlimited", "wallets", "scanner", "stats"] as const;

/** [PENDIENTE] Plans and prices (CLAUDE.md §1). Until then, visitors ask on Instagram. */
export function Pricing() {
  const t = useTranslations("Pricing");
  return (
    <section
      id={sectionIds.pricing}
      aria-labelledby="pricing-title"
      className="bg-primary-soft/40 px-4 py-24 sm:px-8 sm:py-32 dark:bg-surface/40"
    >
      <SectionHeading id="pricing-title" eyebrow={t("eyebrow")} title={t("title")} />
      <Reveal from="scale" className="relative mx-auto mt-14 max-w-md">
        <div className="relative rounded-3xl border border-border bg-surface p-8 shadow-xl shadow-primary/10">
          <p className="text-sm font-semibold text-muted-foreground">{t("perBranch")}</p>
          <p className="mt-1 text-3xl font-extrabold">
            <a
              href={socialLinks.instagram}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-primary underline-offset-4 hover:text-primary"
            >
              {t("pending")}
            </a>
          </p>
          <ul className="mt-7 flex flex-col gap-3.5">
            {INCLUDES.map((key) => (
              <li key={key} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
                <span>{t(`includes.${key}`)}</span>
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className="mt-8 w-full">
            <Link href={appRoutes.signup}>{t("cta")}</Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
