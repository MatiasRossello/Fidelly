import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@fidelly/ui/components/button";

import { Link } from "@/i18n/navigation";
import { appRoutes, sectionIds } from "@/lib/site";

import { Reveal } from "./motion-primitives";
import { SectionHeading } from "./section-heading";

const INCLUDES = ["unlimited", "wallets", "scanner", "stats"] as const;

/** [PENDIENTE] Plans and prices (CLAUDE.md §1). Only a placeholder for now. */
export function Pricing() {
  const t = useTranslations("Pricing");
  return (
    <section
      id={sectionIds.pricing}
      aria-labelledby="pricing-title"
      className="bg-primary-soft/40 px-4 py-24 sm:px-8 sm:py-32 dark:bg-surface/40"
    >
      <SectionHeading
        id="pricing-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <Reveal from="scale" className="relative mx-auto mt-14 max-w-md">
        <div className="relative rounded-3xl border border-border bg-surface p-8 shadow-xl shadow-primary/10">
          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-accent px-4 py-1 text-sm font-bold text-accent-foreground shadow-md motion-safe:animate-[bounce_2.6s_ease-in-out_infinite]">
            {t("badge")}
          </span>
          <p className="text-sm font-semibold text-muted-foreground">{t("perBranch")}</p>
          <p className="mt-1 text-3xl font-extrabold">{t("pending")}</p>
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
