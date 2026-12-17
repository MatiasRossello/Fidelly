"use client";

import { BellRing, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

import { industryPrograms, stampColumns, type Industry } from "@/lib/industries";

import { industryIcons } from "./industry-icon";
import { Float } from "./motion-primitives";
import { QrArt } from "./qr-art";
import { StampGrid } from "./stamp-grid";

/** Stamps already on the sample card: three short of the reward, so the toast has a count. */
const SHORT_BY = 3;

function PassField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.625rem] font-semibold tracking-[0.12em] text-pass-label uppercase">
        {label}
      </p>
      <p className="line-clamp-2 text-sm font-semibold sm:text-base">{value}</p>
    </div>
  );
}

/** The sample stamp card of a business type, as it looks in the customer's wallet. */
function IndustryPass({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  const Icon = industryIcons[industry];
  const { stamps } = industryPrograms[industry];
  const earned = stamps - SHORT_BY;
  return (
    <div className="relative overflow-hidden rounded-3xl bg-pass p-5 text-left text-pass-foreground sm:p-7">
      <div className="relative flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-pass-label text-accent-foreground sm:size-12">
            <Icon className="size-[55%]" strokeWidth={2.4} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg leading-tight font-extrabold">
              {t(`items.${industry}.pass.business`)}
            </p>
            <p className="text-xs text-pass-muted sm:text-sm">
              {t(`items.${industry}.pass.branch`)}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[0.625rem] font-semibold tracking-[0.12em] text-pass-label uppercase">
            {t("common.passStamps")}
          </p>
          <p className="text-xl font-extrabold tabular-nums sm:text-2xl">
            {earned}/{stamps}
          </p>
        </div>
      </div>
      <div className="relative mt-6 flex items-end justify-between gap-5">
        <div className="flex min-w-0 flex-col gap-5">
          <StampGrid
            earned={earned}
            total={stamps}
            animateNext
            size="md"
            icon={Icon}
            className={stampColumns[stamps]?.pass}
          />
          <div className="grid grid-cols-2 gap-4">
            <PassField
              label={t("common.passReward")}
              value={t(`items.${industry}.example.reward`)}
            />
            <PassField label={t("common.passMember")} value={t(`items.${industry}.pass.member`)} />
          </div>
        </div>
        <div className="hidden shrink-0 flex-col items-center gap-2 sm:flex">
          <div className="rounded-xl bg-device-foreground p-2 shadow-lg">
            <QrArt className="size-20" />
          </div>
          <p className="max-w-28 text-center text-[0.625rem] leading-tight text-pass-muted">
            {t("common.passScan")}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Hero illustration of a business page: the sample card on the brand's stacked layers, with
 * the "+1 stamp" toast and the wallet's nearby alert floating around it. Decorative: the text
 * equivalent is the region's label.
 */
export function IndustryStage({ industry }: { industry: Industry }) {
  const t = useTranslations("Industries");
  const Icon = industryIcons[industry];
  const business = t(`items.${industry}.pass.business`);
  return (
    <div
      role="img"
      aria-label={t("common.stageLabel", { business })}
      className="relative mx-auto w-full max-w-lg pt-12 pb-6 sm:pt-12 sm:pb-20"
    >
      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-8 -bottom-6 h-14 rounded-full bg-primary/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-y-4 -rotate-6 rounded-3xl bg-accent shadow-2xl shadow-accent/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -translate-y-2 rotate-3 rounded-3xl border border-border bg-primary-soft"
        />
        <div className="relative shadow-[0_40px_80px_-30px_rgb(36_29_50/0.55)]">
          <IndustryPass industry={industry} />
        </div>
      </div>

      <Float
        distance={10}
        duration={6}
        className="absolute -top-2 right-0 z-10 sm:-top-4 sm:-right-8"
      >
        <div className="flex items-center gap-3 rounded-2xl border border-accent bg-surface-elevated p-3 shadow-2xl shadow-accent/30 dark:shadow-black/60">
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
            <Icon className="size-5" strokeWidth={2.4} aria-hidden="true" />
            <Sparkles className="absolute -top-1 -right-1 size-4 text-primary" aria-hidden="true" />
          </span>
          <div className="min-w-0 pr-1">
            <p className="text-sm font-extrabold">{t("common.toastTitle")}</p>
            <p className="text-xs text-muted-foreground">
              {t("common.toastBody", { count: SHORT_BY - 1 })}
            </p>
          </div>
        </div>
      </Float>

      <Float
        distance={8}
        duration={5.2}
        delay={0.8}
        className="absolute bottom-0 left-0 z-10 hidden sm:-left-8 sm:block"
      >
        <div className="flex w-64 items-start gap-3 rounded-2xl border border-border bg-surface-elevated p-3 shadow-2xl shadow-primary/20 dark:shadow-black/60">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
            <BellRing className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">{t("common.nearbyTitle", { business })}</p>
            <p className="text-xs leading-5 text-muted-foreground">{t("common.nearbyBody")}</p>
          </div>
        </div>
      </Float>
    </div>
  );
}
