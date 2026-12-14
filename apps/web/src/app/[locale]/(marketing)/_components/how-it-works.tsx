import { Gift, QrCode, WalletCards } from "lucide-react";
import { useTranslations } from "next-intl";

import { sectionIds } from "@/lib/site";

import { SectionHeading } from "./section-heading";

const STEPS = [
  { key: "join", Icon: QrCode },
  { key: "save", Icon: WalletCards },
  { key: "stamp", Icon: Gift },
] as const;

export function HowItWorks() {
  const t = useTranslations("How");
  return (
    <section
      id={sectionIds.how}
      aria-labelledby="how-title"
      className="px-4 py-24 sm:px-8 sm:py-32"
    >
      <SectionHeading
        id="how-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <ol className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3">
        {STEPS.map(({ key, Icon }, index) => (
          <li
            key={key}
            className="relative rounded-3xl border border-border bg-surface p-7 shadow-sm"
          >
            <span
              aria-hidden="true"
              className="absolute top-6 right-7 text-6xl leading-none font-extrabold text-primary-soft"
            >
              {index + 1}
            </span>
            <span
              className={
                key === "stamp"
                  ? "grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground"
                  : "grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-soft-foreground"
              }
            >
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <h3 className="relative mt-6 text-xl font-extrabold">{t(`steps.${key}.title`)}</h3>
            <p className="relative mt-2 leading-7 text-muted-foreground">
              {t(`steps.${key}.body`)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
