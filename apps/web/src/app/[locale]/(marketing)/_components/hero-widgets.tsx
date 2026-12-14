"use client";

import { Coffee, Sparkles } from "lucide-react";
import Image from "next/image";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";

import { shownDuringStamp, stampLoopTransition } from "./stamp-loop";

/** iPhone lock-screen style notification: the wallet's nearby alert. */
export function NearbyNotification() {
  const t = useTranslations("Widgets");
  return (
    <div className="w-72 rounded-3xl border border-border bg-surface-elevated p-3.5 shadow-2xl shadow-primary/20 dark:shadow-black/60">
      <div className="flex items-center gap-2 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">
        <Image
          src="/brand/isotipo.png"
          alt=""
          width={20}
          height={20}
          className="size-5 rounded-md"
        />
        {t("nearbyApp")}
        <span className="ml-auto normal-case">{t("nearbyTime")}</span>
      </div>
      <p className="mt-2 text-sm font-bold">{t("nearbyTitle")}</p>
      <p className="text-sm leading-5 text-muted-foreground">{t("nearbyBody")}</p>
    </div>
  );
}

/** "+1 stamp" toast that pops in sync with the stamp being pressed on the card. */
export function StampToast() {
  const t = useTranslations("Widgets");
  return (
    <motion.div
      className="flex w-60 items-center gap-3 rounded-2xl border border-accent bg-surface-elevated p-3.5 shadow-2xl shadow-accent/40 motion-reduce:hidden dark:shadow-black/60"
      initial={{ opacity: 0 }}
      animate={shownDuringStamp}
      transition={stampLoopTransition}
    >
      <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
        <Coffee className="size-5" strokeWidth={2.4} aria-hidden="true" />
        <Sparkles className="absolute -top-1 -right-1 size-4 text-primary" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-extrabold">{t("stampTitle")}</p>
        <p className="text-xs leading-4 text-muted-foreground">{t("stampBody")}</p>
      </div>
    </motion.div>
  );
}
