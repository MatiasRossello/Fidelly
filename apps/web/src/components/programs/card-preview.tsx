"use client";

import {
  nextRewardOf,
  stampRows,
  type Milestone,
  type StampIcon as StampIconKey,
} from "@fidelly/domain";
import { Skeleton } from "@fidelly/ui/components/skeleton";
import { Gift, QrCode, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/components/use-hydrated";
import { StampIcon } from "./stamp-icon";

export interface PreviewData {
  readonly businessName: string;
  readonly programName: string;
  readonly stampsRequired: number;
  readonly rewardDescription: string;
  readonly milestones: readonly Milestone[];
  readonly design: {
    readonly backgroundColor: string;
    readonly foregroundColor: string;
    readonly labelColor: string;
    readonly stampIcon: StampIconKey;
    readonly gradient: { readonly from: string; readonly to: string } | null;
  };
  readonly logoUrl: string | null;
  readonly coverUrl: string | null;
}

/** Stamps shown as already earned in the preview. */
const SAMPLE_STAMPS = 3;
const VALID_HEX = /^#[0-9A-F]{6}$/i;

function safeColor(value: string, fallback: string) {
  return VALID_HEX.test(value) ? value : fallback;
}

function circleClass(earned: boolean, milestone: boolean, final: boolean) {
  const base = "relative flex size-8 items-center justify-center rounded-full";
  if (earned) return `${base} bg-accent text-accent-foreground`;
  // Rewards ahead (partial or final) wear the butter tones: the colour of the reward (§7).
  if (milestone) return `${base} border-2 border-accent bg-accent-soft text-accent-soft-foreground`;
  if (final)
    return `${base} border-2 border-dashed border-accent bg-accent-soft/80 text-accent-soft-foreground`;
  return `${base} border`;
}

function StampGrid({
  data,
  color,
  onPickStamp,
}: {
  readonly data: PreviewData;
  readonly color: string;
  readonly onPickStamp: ((stamp: number) => void) | undefined;
}) {
  const t = useTranslations("programs.preview");
  const total = Math.min(Math.max(data.stampsRequired, 0), 30);
  const rewards = new Map(data.milestones.map((milestone) => [milestone.stamp, milestone.reward]));
  return (
    <div
      role={onPickStamp ? "group" : undefined}
      aria-label={onPickStamp ? t("stampsGroup") : undefined}
      aria-hidden={onPickStamp ? undefined : true}
      className="grid gap-1.5"
    >
      {stampRows(total).map((count, row, rowsList) => (
        <div key={row} className="flex justify-center gap-1.5">
          {Array.from({ length: count }, (_, column) => {
            const stamp = rowsList.slice(0, row).reduce((sum, size) => sum + size, 0) + column + 1;
            const reward = rewards.get(stamp);
            const earned = stamp <= SAMPLE_STAMPS;
            const final = stamp === total;
            const className = circleClass(earned, reward !== undefined, final);
            const content = earned ? (
              <StampIcon icon={data.design.stampIcon} className="size-5" />
            ) : reward !== undefined ? (
              <Gift aria-hidden="true" className="size-4" />
            ) : final ? (
              <Trophy aria-hidden="true" className="size-4" />
            ) : null;
            const badge =
              earned && reward !== undefined ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-accent bg-accent-soft"
                />
              ) : null;
            if (!onPickStamp || final) {
              return (
                <span
                  key={stamp}
                  className={className}
                  style={
                    earned || reward !== undefined || final ? undefined : { borderColor: color }
                  }
                  aria-hidden="true"
                >
                  {content}
                  {badge}
                </span>
              );
            }
            return (
              <button
                key={stamp}
                type="button"
                onClick={() => {
                  onPickStamp(stamp);
                }}
                aria-label={
                  reward === undefined
                    ? t("pickStamp", { stamp })
                    : t("pickStampWith", { stamp, reward })
                }
                className={`${className} cursor-pointer outline-none transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:scale-100`}
                style={earned || reward !== undefined ? undefined : { borderColor: color }}
              >
                {content}
                {badge}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Logo({ url, label }: { readonly url: string | null; readonly label: string }) {
  if (!url) return <span className="size-8 rounded-md bg-white/20" aria-hidden="true" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={label} className="size-8 rounded-md object-contain" />;
}

/**
 * Live preview of the pass in the iPhone (storeCard) style, the one that shows the most of the
 * design; Android draws the same colours and texts. Purely
 * visual: the real passes are built in Fase 2. Colours go in inline styles, so it renders
 * after hydration only (strict CSP blocks server-rendered style attributes).
 */
export function CardPreview({
  data,
  onPickStamp,
}: {
  readonly data: PreviewData;
  /** When given, every stamp before the last is a button to set its partial reward. */
  readonly onPickStamp?: (stamp: number) => void;
}) {
  const t = useTranslations("programs.preview");
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <div className="mx-auto w-full max-w-sm">
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }
  const background = safeColor(data.design.backgroundColor, "#603BC2");
  const foreground = safeColor(data.design.foregroundColor, "#FFFFFF");
  const label = safeColor(data.design.labelColor, "#FFE08A");
  const gradient = data.design.gradient
    ? {
        from: safeColor(data.design.gradient.from, background),
        to: safeColor(data.design.gradient.to, background),
      }
    : null;
  const progress = `${SAMPLE_STAMPS}/${data.stampsRequired}`;
  const logoAlt = t("logoAlt", { name: data.businessName });
  const next = nextRewardOf(
    {
      stampsRequired: data.stampsRequired,
      rewardDescription: data.rewardDescription,
      milestones: data.milestones.filter((milestone) => milestone.stamp < data.stampsRequired),
    },
    SAMPLE_STAMPS,
  );

  return (
    <div className="mx-auto w-full max-w-sm">
      <div
        className="grid gap-4 rounded-2xl p-4 shadow-lg ring-1 ring-black/5"
        style={{ backgroundColor: background, color: foreground }}
        data-testid="preview-iphone"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Logo url={data.logoUrl} label={logoAlt} />
            <span className="text-sm font-semibold">{data.businessName}</span>
          </span>
          <span className="text-right">
            <span className="block text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
              {t("stamps")}
            </span>
            <span className="text-lg font-semibold">{progress}</span>
          </span>
        </div>
        {data.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.coverUrl} alt="" className="h-20 w-full rounded-lg object-cover" />
        ) : null}
        {gradient ? (
          // The stamp strip with its gradient, as the wallet draws it (ADR 0014).
          <div
            className="-mx-1 rounded-xl p-3"
            style={{ backgroundImage: `linear-gradient(135deg, ${gradient.from}, ${gradient.to})` }}
            data-testid="preview-strip"
          >
            <StampGrid data={data} color={foreground} onPickStamp={onPickStamp} />
          </div>
        ) : (
          <StampGrid data={data} color={foreground} onPickStamp={onPickStamp} />
        )}
        <div className="grid gap-0.5">
          <span className="text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
            {t("reward")}
          </span>
          <span className="text-sm">{data.rewardDescription || t("rewardPlaceholder")}</span>
        </div>
        {next.stamp < data.stampsRequired ? (
          <div className="grid gap-0.5" data-testid="preview-next-reward">
            <span className="text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
              {t("nextReward", { stamp: next.stamp })}
            </span>
            <span className="text-sm">{next.reward}</span>
          </div>
        ) : null}
        <div className="grid gap-0.5">
          <span className="text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
            {t("program")}
          </span>
          <span className="text-sm font-semibold">{data.programName || t("namePlaceholder")}</span>
        </div>
        <div className="mx-auto flex size-28 items-center justify-center rounded-lg bg-white text-black">
          <QrCode aria-hidden="true" className="size-20" />
        </div>
      </div>
    </div>
  );
}
