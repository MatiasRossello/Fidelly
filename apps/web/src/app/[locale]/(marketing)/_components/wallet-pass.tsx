"use client";

import { Coffee } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@fidelly/ui/lib/utils";

import { QrArt } from "./qr-art";
import { StampGrid } from "./stamp-grid";
import { hiddenDuringStamp, shownDuringStamp, stampLoopTransition } from "./stamp-loop";
import { motion } from "./csp-motion";

const EARNED = 7;
const TOTAL = 10;

/** "7 de 10" that becomes "8 de 10" while the new stamp shows. Static under reduced motion. */
function ProgressCount({ animate, className }: { animate: boolean; className?: string }) {
  const t = useTranslations("Card");
  const current = t("progress", { count: EARNED, total: TOTAL });
  if (!animate) return <span className={className}>{current}</span>;

  return (
    <span className={cn("relative inline-grid", className)}>
      <span className="sr-only">{current}</span>
      <motion.span
        aria-hidden="true"
        className="col-start-1 row-start-1 motion-reduce:opacity-100!"
        animate={hiddenDuringStamp}
        transition={stampLoopTransition}
      >
        {current}
      </motion.span>
      <motion.span
        aria-hidden="true"
        className="col-start-1 row-start-1 opacity-0 motion-reduce:hidden"
        animate={shownDuringStamp}
        transition={stampLoopTransition}
      >
        {t("progress", { count: EARNED + 1, total: TOTAL })}
      </motion.span>
    </span>
  );
}

function ShopLogo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-pass-label text-accent-foreground",
        className,
      )}
    >
      <Coffee aria-hidden="true" className="size-[55%]" strokeWidth={2.4} />
    </span>
  );
}

function Field({
  label,
  value,
  align = "start",
}: {
  label: string;
  value: string;
  align?: "start" | "end";
}) {
  return (
    <div className={cn("min-w-0", align === "end" && "text-right")}>
      <p className="text-[0.625rem] font-semibold tracking-[0.12em] text-pass-label uppercase">
        {label}
      </p>
      <p className="truncate text-sm font-semibold sm:text-base">{value}</p>
    </div>
  );
}

/** Big landscape pass used on the hero 3D stage. */
export function HeroPass() {
  const t = useTranslations("Card");
  return (
    <div className="relative overflow-hidden bg-pass p-5 text-left text-pass-foreground sm:p-8">
      {/* Soft light, like the brand isotype */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 hidden size-72 rounded-full bg-pass-muted/25 blur-3xl sm:block"
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShopLogo className="size-11 sm:size-12" />
          <div>
            <p className="text-lg leading-tight font-extrabold sm:text-xl">{t("business")}</p>
            <p className="text-xs text-pass-muted sm:text-sm">{t("branch")}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[0.625rem] font-semibold tracking-[0.12em] text-pass-label uppercase">
            {t("stampsLabel")}
          </p>
          <ProgressCount animate className="text-xl font-extrabold tabular-nums sm:text-2xl" />
        </div>
      </div>

      <div className="relative mt-6 flex flex-col gap-6 sm:mt-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-6">
          <StampGrid earned={EARNED} total={TOTAL} animateNext size="lg" />
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-6 sm:grid-cols-2">
            <Field label={t("rewardLabel")} value={t("reward")} />
            <Field label={t("memberLabel")} value={t("member")} />
          </div>
        </div>
        <div className="hidden shrink-0 flex-col items-center gap-2 sm:flex">
          <div className="rounded-xl bg-device-foreground p-2.5 shadow-lg">
            <QrArt className="size-24" />
          </div>
          <p className="max-w-32 text-center text-[0.625rem] leading-tight text-pass-muted">
            {t("scanHint")}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Apple Wallet "storeCard" look: header fields, stamp strip, secondary fields, centered code. */
export function ApplePass() {
  const t = useTranslations("Card");
  return (
    <div className="overflow-hidden rounded-2xl bg-pass text-pass-foreground shadow-xl">
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <div className="flex items-center gap-2">
          <ShopLogo className="size-7" />
          <span className="text-sm font-bold">{t("business")}</span>
        </div>
        <div className="text-right">
          <p className="text-[0.55rem] font-semibold tracking-[0.12em] text-pass-label uppercase">
            {t("stampsLabel")}
          </p>
          <ProgressCount animate={false} className="text-sm font-extrabold tabular-nums" />
        </div>
      </div>
      <div className="mt-3 grid place-items-center bg-pass-muted/15 px-4 py-4">
        <StampGrid earned={EARNED} total={TOTAL} size="sm" />
      </div>
      <div className="grid grid-cols-2 gap-3 px-4 pt-3">
        <Field label={t("rewardLabel")} value={t("reward")} />
        <Field label={t("memberLabel")} value={t("member")} align="end" />
      </div>
      <div className="grid place-items-center px-4 pt-4 pb-5">
        <div className="rounded-lg bg-device-foreground p-2">
          <QrArt seed={11} className="size-20" />
        </div>
      </div>
    </div>
  );
}

/** Google Wallet loyalty card look: issuer header, program title, points, hero strip, code. */
export function GooglePass() {
  const t = useTranslations("Card");
  return (
    <div className="overflow-hidden rounded-3xl bg-pass text-pass-foreground shadow-xl">
      <div className="flex items-center gap-2.5 px-5 pt-5">
        <ShopLogo className="size-8" />
        <span className="text-sm font-semibold">{t("business")}</span>
      </div>
      <p className="px-5 pt-3 text-lg leading-snug font-bold">{t("reward")}</p>
      <div className="grid grid-cols-2 gap-3 px-5 pt-3">
        <div>
          <p className="text-[0.625rem] font-medium text-pass-muted">{t("stampsLabel")}</p>
          <ProgressCount animate={false} className="text-base font-bold tabular-nums" />
        </div>
        <div className="text-right">
          <p className="text-[0.625rem] font-medium text-pass-muted">{t("memberLabel")}</p>
          <p className="text-base font-bold">{t("member")}</p>
        </div>
      </div>
      <div className="grid place-items-center px-5 pt-4">
        <div className="rounded-2xl bg-device-foreground p-2.5">
          <QrArt seed={23} className="size-20" />
        </div>
      </div>
      <div className="mt-5 grid place-items-center bg-pass-muted/15 px-5 py-4">
        <StampGrid earned={EARNED} total={TOTAL} size="sm" />
      </div>
    </div>
  );
}
