import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { sectionIds } from "@/lib/site";

import { Float, Parallax, Reveal } from "./motion-primitives";
import { AndroidPhone, IPhone } from "./phones";
import { SectionHeading } from "./section-heading";
import { ApplePass, GooglePass } from "./wallet-pass";

export function Wallets() {
  const t = useTranslations("Wallets");
  return (
    <section
      id={sectionIds.wallets}
      aria-labelledby="wallets-title"
      className="overflow-x-clip px-4 py-24 sm:px-8 sm:py-32"
    >
      <SectionHeading
        id="wallets-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <div className="mx-auto mt-16 flex max-w-5xl flex-col items-center justify-center gap-14 md:flex-row md:items-start md:gap-20">
        <Reveal from="left">
          <Parallax offset={36}>
            <figure className="flex flex-col items-center gap-5 md:-rotate-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-bold shadow-sm">
                <span className="size-2 rounded-full bg-primary" />
                {t("appleBadge")}
              </span>
              <Float distance={10} duration={5.5}>
                <IPhone>
                  <ApplePass />
                </IPhone>
              </Float>
              <figcaption className="text-sm font-semibold text-muted-foreground">
                {t("apple")}
              </figcaption>
            </figure>
          </Parallax>
        </Reveal>
        <Reveal from="right" delay={0.12}>
          <Parallax offset={-36}>
            <figure className="flex flex-col items-center gap-5 md:mt-12 md:rotate-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-bold shadow-sm">
                <span className="size-2 rounded-full bg-primary" />
                {t("googleBadge")}
              </span>
              <Float distance={10} duration={6.2} delay={0.8}>
                <AndroidPhone>
                  <GooglePass />
                </AndroidPhone>
              </Float>
              <figcaption className="text-sm font-semibold text-muted-foreground">
                {t("google")}
              </figcaption>
            </figure>
          </Parallax>
        </Reveal>
      </div>
      <Reveal>
        <p className="mx-auto mt-12 flex max-w-xl items-center justify-center gap-2 text-center text-sm text-muted-foreground">
          <RefreshCw
            className="size-4 shrink-0 text-primary motion-safe:animate-[spin_6s_linear_infinite]"
            aria-hidden="true"
          />
          {t("note")}
        </p>
      </Reveal>
    </section>
  );
}
