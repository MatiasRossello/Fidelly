"use client";

import { Coffee, Plus, WalletCards } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { cn } from "@fidelly/ui/lib/utils";

import { sectionIds } from "@/lib/site";

import { QrArt } from "./qr-art";
import { SectionHeading } from "./section-heading";
import { StampGrid } from "./stamp-grid";
import { shownDuringStamp, stampLoopTransition } from "./stamp-loop";
import { motion } from "./csp-motion";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.3 } as const;
const SAVE_LOOP = { duration: 3.6, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" } as const;

function ShopBadge({ dark = false }: { dark?: boolean }) {
  const t = useTranslations("Card");
  return (
    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span className="grid size-5 place-items-center rounded-full bg-pass-label text-accent-foreground">
        <Coffee className="size-3" strokeWidth={2.6} />
      </span>
      <span
        className={cn("text-[0.7rem] font-bold", dark ? "text-pass-foreground" : "text-foreground")}
      >
        {t("business")}
      </span>
    </span>
  );
}

/** Step 1: a counter stand with the shop's QR being scanned. */
function ScanScene() {
  const t = useTranslations("How.visual");
  return (
    <div className="w-40 -rotate-3 rounded-2xl border border-border bg-surface p-3 shadow-xl shadow-primary/10">
      <ShopBadge />
      <div className="relative mt-2.5 rounded-xl bg-white p-2.5">
        <QrArt seed={11} className="block h-auto w-full" />
        {(
          [
            "top-1 left-1 border-t-2 border-l-2",
            "top-1 right-1 border-t-2 border-r-2",
            "bottom-1 left-1 border-b-2 border-l-2",
            "right-1 bottom-1 border-r-2 border-b-2",
          ] as const
        ).map((corner) => (
          <span
            key={corner}
            className={cn("absolute size-4 rounded-[3px] border-primary", corner)}
          />
        ))}
        <motion.span
          className="absolute inset-x-2 h-0.5 rounded-full bg-primary shadow-[0_0_14px_2px_var(--primary)] motion-reduce:hidden"
          animate={{ top: ["12%", "86%", "12%"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <p className="mt-2.5 text-center text-[0.7rem] font-bold">{t("scanCaption")}</p>
    </div>
  );
}

/** Step 2: the Wallet app; the new pass slides in at the front of the stack. */
function SaveScene() {
  const t = useTranslations("How.visual");
  const card = useTranslations("Card");
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-56 w-40 overflow-hidden rounded-[1.9rem] border-[5px] border-device-frame bg-device shadow-2xl shadow-primary/25">
        {/* Dynamic island */}
        <span className="absolute top-1.5 left-1/2 h-3.5 w-12 -translate-x-1/2 rounded-full bg-black" />

        {/* Wallet header */}
        <div className="flex items-center justify-between px-3 pt-7">
          <span className="text-sm font-extrabold text-device-foreground">{t("walletTitle")}</span>
          <span className="grid size-5 place-items-center rounded-full bg-device-foreground/15 text-device-foreground">
            <Plus className="size-3" strokeWidth={3} />
          </span>
        </div>

        {/* Passes already saved: only their top edge shows, like the real stack */}
        <div className="mt-2.5 px-2">
          <div className="h-14 rounded-lg bg-accent px-2 pt-1.5">
            <span className="block h-1.5 w-10 rounded-full bg-accent-foreground/30" />
          </div>
          <div className="-mt-9 h-14 rounded-lg bg-primary-soft px-2 pt-1.5 shadow-[0_-2px_6px_rgb(0_0_0/0.25)]">
            <span className="block h-1.5 w-12 rounded-full bg-primary-soft-foreground/30" />
          </div>
          <div className="-mt-9 h-14 rounded-lg bg-surface-elevated px-2 pt-1.5 shadow-[0_-2px_6px_rgb(0_0_0/0.35)]">
            <span className="block h-1.5 w-8 rounded-full bg-foreground/25" />
          </div>
        </div>

        {/* The new Café Luna pass, sliding in at the front */}
        <motion.div
          className="absolute inset-x-2 top-[7.4rem] rounded-xl bg-pass p-2.5 shadow-[0_-4px_14px_rgb(0_0_0/0.45)]"
          initial={{ y: 130 }}
          animate={{ y: [130, 0, 0, 130] }}
          transition={{ ...SAVE_LOOP, times: [0, 0.3, 0.85, 1] }}
        >
          <div className="flex items-center justify-between gap-2">
            <ShopBadge dark />
            <span className="shrink-0 text-[0.55rem] font-bold text-pass-label">
              {card("progress", { count: 0, total: 10 })}
            </span>
          </div>
          <div className="mt-2.5 flex justify-between">
            {Array.from({ length: 5 }, (_, index) => (
              <span
                key={index}
                className="size-4 rounded-full border border-dashed border-pass-muted/70"
              />
            ))}
          </div>
        </motion.div>

        <span className="absolute bottom-1.5 left-1/2 h-1 w-14 -translate-x-1/2 rounded-full bg-device-foreground/40" />
      </div>

      <motion.span
        className="inline-flex items-center gap-1.5 rounded-full bg-device px-3.5 py-1.5 text-[0.7rem] font-semibold text-device-foreground shadow-md"
        animate={{ scale: [1, 0.92, 1, 1] }}
        transition={{ ...SAVE_LOOP, times: [0, 0.06, 0.14, 1] }}
      >
        <WalletCards className="size-3.5" />
        {t("addButton")}
      </motion.span>
    </div>
  );
}

/** Step 3: the last stamp lands and the reward shows up. */
function RewardScene() {
  const t = useTranslations("How.visual");
  const card = useTranslations("Card");
  return (
    <div className="relative w-52 rounded-2xl bg-pass p-3.5 shadow-xl shadow-primary/20">
      <div className="flex items-center justify-between">
        <ShopBadge dark />
        <span className="text-[0.6rem] font-semibold tracking-wider text-pass-label uppercase">
          {card("stampsLabel")}
        </span>
      </div>
      <StampGrid earned={9} total={10} animateNext columns={5} size="sm" className="mt-3" />
      <motion.span
        className="absolute -top-3 -right-4 rotate-6 rounded-full bg-accent px-3 py-1 text-[0.7rem] font-extrabold text-accent-foreground shadow-lg motion-reduce:hidden"
        initial={{ opacity: 0 }}
        animate={shownDuringStamp}
        transition={stampLoopTransition}
      >
        {t("reward")}
      </motion.span>
    </div>
  );
}

const STEPS: { key: "join" | "save" | "stamp"; Scene: () => ReactNode }[] = [
  { key: "join", Scene: ScanScene },
  { key: "save", Scene: SaveScene },
  { key: "stamp", Scene: RewardScene },
];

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

      <div className="relative mx-auto mt-16 max-w-6xl">
        {/* Progress line joining the three steps (desktop) */}
        <div
          aria-hidden="true"
          className="absolute top-5 right-[16.66%] left-[16.66%] hidden h-0.5 rounded-full bg-border md:block"
        >
          <motion.div
            className="h-full origin-left rounded-full bg-primary"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={VIEWPORT}
            transition={{ duration: 1.4, delay: 0.3, ease: EASE_OUT }}
          />
        </div>

        <ol className="grid gap-14 md:grid-cols-3 md:gap-8">
          {STEPS.map(({ key, Scene }, index) => (
            <motion.li
              key={key}
              className="flex flex-col items-center text-center"
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.75, delay: index * 0.18, ease: EASE_OUT }}
            >
              <motion.span
                aria-hidden="true"
                className={cn(
                  "relative z-10 grid size-10 place-items-center rounded-full text-base font-extrabold ring-8 ring-background",
                  key === "stamp"
                    ? "bg-accent text-accent-foreground"
                    : "bg-primary text-primary-foreground",
                )}
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={VIEWPORT}
                transition={{
                  type: "spring",
                  stiffness: 380,
                  damping: 18,
                  delay: 0.3 + index * 0.45,
                }}
              >
                {index + 1}
              </motion.span>

              <div
                aria-hidden="true"
                className="group relative mt-7 grid aspect-[5/4] w-full max-w-sm place-items-center overflow-hidden rounded-3xl border border-border bg-primary-soft/50 transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/10 dark:bg-surface"
              >
                <div className="absolute inset-0 [background-image:radial-gradient(var(--border)_1.2px,transparent_1.2px)] [background-size:18px_18px]" />
                <div className="relative transition-transform duration-500 motion-safe:group-hover:scale-105">
                  <Scene />
                </div>
              </div>

              <h3 className="mt-7 text-xl font-extrabold">{t(`steps.${key}.title`)}</h3>
              <p className="mt-2 max-w-xs leading-7 text-muted-foreground">
                {t(`steps.${key}.body`)}
              </p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
