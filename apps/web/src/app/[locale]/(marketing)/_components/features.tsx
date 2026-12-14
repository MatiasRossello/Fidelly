import { BarChart3, Cake, MapPin, Megaphone, ScanLine, Store } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@fidelly/ui/lib/utils";

import { sectionIds } from "@/lib/site";

import { SectionHeading } from "./section-heading";

const FEATURES = [
  { key: "scanner", Icon: ScanLine, span: "md:col-span-2", reward: false },
  { key: "nearby", Icon: MapPin, span: "", reward: false },
  { key: "birthday", Icon: Cake, span: "", reward: true },
  { key: "stats", Icon: BarChart3, span: "md:col-span-2", reward: false },
  { key: "branches", Icon: Store, span: "md:col-span-2", reward: false },
  { key: "campaigns", Icon: Megaphone, span: "", reward: false },
] as const;

export function Features() {
  const t = useTranslations("Features");
  return (
    <section
      id={sectionIds.features}
      aria-labelledby="features-title"
      className="bg-primary-soft/40 px-4 py-24 sm:px-8 sm:py-32 dark:bg-surface/40"
    >
      <SectionHeading
        id="features-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <ul className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3">
        {FEATURES.map(({ key, Icon, span, reward }) => (
          <li
            key={key}
            className={cn(
              "group rounded-3xl border border-border bg-surface p-7 shadow-sm transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/10",
              reward && "border-accent bg-accent-soft",
              span,
            )}
          >
            <span
              className={cn(
                "grid size-12 place-items-center rounded-2xl transition-transform duration-300 motion-safe:group-hover:-rotate-6",
                reward
                  ? "bg-accent text-accent-foreground"
                  : "bg-primary-soft text-primary-soft-foreground",
              )}
            >
              <Icon className="size-6" aria-hidden="true" />
            </span>
            <h3 className="mt-6 text-xl font-extrabold">{t(`items.${key}.title`)}</h3>
            <p className="mt-2 max-w-md leading-7 text-muted-foreground">
              {t(`items.${key}.body`)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
