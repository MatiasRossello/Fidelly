import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { cn } from "@fidelly/ui/lib/utils";

import { sectionIds } from "@/lib/site";

import { SectionHeading } from "./section-heading";
import { ApplePass, GooglePass } from "./wallet-pass";

function PhoneFrame({ kind, children }: { kind: "iphone" | "android"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "relative w-[17.5rem] border-[10px] border-device-frame bg-device p-3 pt-10 shadow-2xl shadow-primary/20 sm:w-[19rem]",
        kind === "iphone" ? "rounded-[3rem]" : "rounded-[2.4rem]",
      )}
    >
      {kind === "iphone" ? (
        <span className="absolute top-3 left-1/2 h-6 w-24 -translate-x-1/2 rounded-full bg-device-frame" />
      ) : (
        <span className="absolute top-3.5 left-1/2 size-4 -translate-x-1/2 rounded-full bg-device-frame" />
      )}
      {children}
      <span className="mx-auto mt-4 block h-1 w-24 rounded-full bg-device-foreground/40" />
    </div>
  );
}

export function Wallets() {
  const t = useTranslations("Wallets");
  return (
    <section
      id={sectionIds.wallets}
      aria-labelledby="wallets-title"
      className="px-4 py-24 sm:px-8 sm:py-32"
    >
      <SectionHeading
        id="wallets-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />
      <div className="mx-auto mt-16 flex max-w-5xl flex-col items-center justify-center gap-14 md:flex-row md:items-start md:gap-20">
        <figure className="flex flex-col items-center gap-5 md:-rotate-3">
          <PhoneFrame kind="iphone">
            <ApplePass />
          </PhoneFrame>
          <figcaption className="text-sm font-semibold text-muted-foreground">
            {t("apple")}
          </figcaption>
        </figure>
        <figure className="flex flex-col items-center gap-5 md:mt-12 md:rotate-3">
          <PhoneFrame kind="android">
            <GooglePass />
          </PhoneFrame>
          <figcaption className="text-sm font-semibold text-muted-foreground">
            {t("google")}
          </figcaption>
        </figure>
      </div>
      <p className="mx-auto mt-12 flex max-w-xl items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <RefreshCw className="size-4 shrink-0 text-primary" aria-hidden="true" />
        {t("note")}
      </p>
    </section>
  );
}
