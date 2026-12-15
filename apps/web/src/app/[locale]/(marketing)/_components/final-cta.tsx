import { ArrowRight, Coffee } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { Button } from "@fidelly/ui/components/button";

import { Link } from "@/i18n/navigation";
import { appRoutes } from "@/lib/site";

import { Float, Reveal } from "./motion-primitives";

// Decorative stamps floating around the call to action.
const FLOATING_STAMPS = [
  { className: "top-10 left-[8%] size-12", delay: 0, duration: 5 },
  { className: "bottom-12 left-[14%] size-9", delay: 1.2, duration: 6 },
  { className: "top-14 right-[10%] size-10", delay: 0.6, duration: 5.6 },
  { className: "right-[16%] bottom-10 size-14", delay: 1.8, duration: 6.6 },
] as const;

export function FinalCta() {
  const t = useTranslations("FinalCta");
  return (
    <section aria-labelledby="final-cta-title" className="px-4 pb-24 sm:px-8 sm:pb-32">
      <Reveal from="scale" className="mx-auto max-w-5xl">
        <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-pass px-6 py-16 text-center text-pass-foreground sm:px-16 sm:py-20">
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div className="absolute -top-24 -left-20 size-80 rounded-full bg-pass-muted/25 blur-3xl" />
            <div className="absolute -right-16 -bottom-28 size-80 rounded-full bg-pass-label/35 blur-3xl" />
          </div>
          {FLOATING_STAMPS.map(({ className, delay, duration }) => (
            <Float
              key={className}
              delay={delay}
              duration={duration}
              distance={14}
              className={`absolute -z-10 hidden md:block ${className}`}
            >
              <span
                aria-hidden="true"
                className="grid size-full place-items-center rounded-full bg-pass-label text-pass shadow-lg"
              >
                <Coffee className="size-1/2" strokeWidth={2.4} />
              </span>
            </Float>
          ))}
          <Image
            src="/brand/isotipo.png"
            alt=""
            width={88}
            height={88}
            className="mx-auto size-20 drop-shadow-xl motion-safe:animate-[bounce_3s_ease-in-out_infinite]"
          />
          <h2
            id="final-cta-title"
            className="mx-auto mt-6 max-w-2xl text-3xl font-extrabold tracking-tight text-balance sm:text-5xl"
          >
            {t("title")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-pass-muted sm:text-lg">
            {t("subtitle")}
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" variant="reward" className="group w-full sm:w-auto">
              <Link href={appRoutes.signup}>
                {t("cta")}
                <ArrowRight
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="w-full text-pass-foreground hover:bg-pass-foreground/10 hover:text-pass-foreground sm:w-auto"
            >
              <Link href={appRoutes.login}>{t("secondary")}</Link>
            </Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
