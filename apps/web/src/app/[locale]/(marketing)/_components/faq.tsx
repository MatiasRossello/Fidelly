import { useTranslations } from "next-intl";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@fidelly/ui/components/accordion";

import { sectionIds } from "@/lib/site";

import { Reveal } from "./motion-primitives";
import { SectionHeading } from "./section-heading";

/** Also read by the home page for its FAQPage structured data. */
export const faqQuestions = ["app", "location", "lost", "cheating", "data"] as const;

export function Faq() {
  const t = useTranslations("Faq");
  return (
    <section
      id={sectionIds.faq}
      aria-labelledby="faq-title"
      className="px-4 py-24 sm:px-8 sm:py-32"
    >
      <SectionHeading id="faq-title" eyebrow={t("eyebrow")} title={t("title")} />
      <Reveal delay={0.1}>
        <Accordion
          type="single"
          collapsible
          className="mx-auto mt-12 max-w-2xl rounded-3xl border border-border bg-surface px-6 shadow-sm sm:px-8"
        >
          {faqQuestions.map((key) => (
            <AccordionItem key={key} value={key}>
              <AccordionTrigger>{t(`items.${key}.q`)}</AccordionTrigger>
              <AccordionContent>{t(`items.${key}.a`)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Reveal>
    </section>
  );
}
