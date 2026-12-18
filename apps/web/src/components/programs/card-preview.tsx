"use client";

import { nextRewardOf, type Milestone, type StampIcon as StampIconKey } from "@fidelly/domain";
import {
  EARNED,
  iconBox,
  MILESTONE_FILL,
  starPath,
  STRIP_HEIGHT,
  STRIP_WIDTH,
  stripLayout,
  type StripStamp,
} from "@fidelly/wallet-apple/strip-layout";
import { Skeleton } from "@fidelly/ui/components/skeleton";
import { BatteryFull, Ellipsis, Pencil, QrCode, Signal, Wifi } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { useHydrated } from "@/components/use-hydrated";
import { stampMarkup } from "./stamp-icon";

export interface PreviewData {
  readonly businessName: string;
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
}

/** The reward typed right on the card. */
export interface RewardEditor {
  readonly onChange: (value: string) => void;
  readonly placeholder: string;
  readonly invalid: boolean;
  readonly describedBy: string | undefined;
}

/** Stamps shown as already earned in the preview. */
const SAMPLE_STAMPS = 3;
const VALID_HEX = /^#[0-9A-F]{6}$/i;
// The strip's star is Deep Plum on butter, as the server draws it.
const INK = "#241D32";

function safeColor(value: string, fallback: string) {
  return VALID_HEX.test(value) ? value : fallback;
}

const percent = (value: number, of: number) => `${String((value / of) * 100)}%`;

/** One stamp of the strip, drawn as the pass server draws it (strip-layout.ts). */
function StripStampShape({
  stamp,
  icon,
  foreground,
}: {
  readonly stamp: StripStamp;
  readonly icon: StampIconKey;
  readonly foreground: string;
}) {
  const { cx, cy, radius } = stamp;
  if (stamp.kind === "earned") {
    const box = iconBox(stamp);
    return (
      <>
        <circle cx={cx} cy={cy} r={radius} fill={EARNED} />
        <svg
          x={box.x}
          y={box.y}
          width={box.size}
          height={box.size}
          viewBox="0 0 32 32"
          dangerouslySetInnerHTML={stampMarkup(icon)}
        />
      </>
    );
  }
  if (stamp.kind === "milestone") {
    return (
      <>
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={MILESTONE_FILL}
          stroke={EARNED}
          strokeWidth={radius * 0.12}
        />
        <path d={starPath(cx, cy, radius * 0.45)} fill={INK} fillOpacity={0.75} />
      </>
    );
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={radius * 0.92}
      fill="none"
      stroke={foreground}
      strokeOpacity={0.6}
      strokeWidth={radius * 0.12}
    />
  );
}

/**
 * The stamp strip, edge to edge at Apple's 375 × 144 proportion and with the same drawing the
 * server makes, so the preview is the real pass. Stamps before the last are buttons to set a
 * partial reward when `onPickStamp` is given.
 */
function Strip({
  data,
  background,
  foreground,
  gradient,
  onPickStamp,
}: {
  readonly data: PreviewData;
  readonly background: string;
  readonly foreground: string;
  readonly gradient: { readonly from: string; readonly to: string } | null;
  readonly onPickStamp: ((stamp: number) => void) | undefined;
}) {
  const t = useTranslations("programs.preview");
  const gradientId = `strip-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const total = Math.min(Math.max(data.stampsRequired, 0), 30);
  const stamps =
    total > 0
      ? stripLayout({
          stamps: SAMPLE_STAMPS,
          stampsRequired: total,
          milestones: data.milestones.map((milestone) => milestone.stamp),
        })
      : [];
  const rewards = new Map(data.milestones.map((milestone) => [milestone.stamp, milestone.reward]));
  return (
    <div
      className="relative"
      data-testid="preview-strip"
      data-gradient={gradient ? `${gradient.from} ${gradient.to}` : undefined}
    >
      <svg
        viewBox={`0 0 ${String(STRIP_WIDTH)} ${String(STRIP_HEIGHT)}`}
        aria-hidden="true"
        className="block w-full"
      >
        {gradient ? (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={gradient.from} />
              <stop offset="1" stopColor={gradient.to} />
            </linearGradient>
          </defs>
        ) : null}
        <rect
          width={STRIP_WIDTH}
          height={STRIP_HEIGHT}
          fill={gradient ? `url(#${gradientId})` : background}
        />
        {stamps.map((stamp) => (
          <StripStampShape
            key={stamp.stamp}
            stamp={stamp}
            icon={data.design.stampIcon}
            foreground={foreground}
          />
        ))}
      </svg>
      {onPickStamp ? (
        <div role="group" aria-label={t("stampsGroup")} className="absolute inset-0">
          {stamps
            .filter((stamp) => stamp.stamp < total)
            .map((stamp) => {
              const reward = rewards.get(stamp.stamp);
              return (
                <button
                  key={stamp.stamp}
                  type="button"
                  onClick={() => {
                    onPickStamp(stamp.stamp);
                  }}
                  aria-label={
                    reward === undefined
                      ? t("pickStamp", { stamp: stamp.stamp })
                      : t("pickStampWith", { stamp: stamp.stamp, reward })
                  }
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full ring-current/70 outline-none transition-shadow hover:ring-2 focus-visible:ring-3 motion-reduce:transition-none"
                  style={{
                    left: percent(stamp.cx, STRIP_WIDTH),
                    top: percent(stamp.cy, STRIP_HEIGHT),
                    width: percent(stamp.radius * 2, STRIP_WIDTH),
                    height: percent(stamp.radius * 2, STRIP_HEIGHT),
                  }}
                />
              );
            })}
        </div>
      ) : null}
    </div>
  );
}

/** A pass field: small label in the label colour over its value. */
function PassField({
  label,
  color,
  align = "left",
  fixed = false,
  children,
}: {
  readonly label: string;
  readonly color: string;
  readonly align?: "left" | "right";
  /** Keeps its width; the business name next to it is cut instead. */
  readonly fixed?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      className={`grid gap-0.5 ${fixed ? "shrink-0" : "min-w-0"} ${align === "right" ? "text-right" : ""}`}
    >
      <span
        className="truncate text-[0.62rem] font-semibold tracking-wide uppercase"
        style={{ color }}
      >
        {label}
      </span>
      {children}
    </div>
  );
}

function RewardInput({
  value,
  editor,
  label,
}: {
  readonly value: string;
  readonly editor: RewardEditor;
  readonly label: string;
}) {
  return (
    <span className="relative flex items-center">
      <input
        name="rewardDescription"
        aria-label={label}
        aria-invalid={editor.invalid || undefined}
        aria-describedby={editor.describedBy}
        value={value}
        maxLength={120}
        required
        placeholder={editor.placeholder}
        onChange={(event) => {
          editor.onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        className={`-ml-1 w-full min-w-0 truncate rounded-md bg-transparent py-0.5 pr-5 pl-1 text-sm outline-1 outline-current/45 outline-dashed transition-[outline-color] placeholder:text-current placeholder:opacity-60 hover:outline-current focus:outline-2 focus:outline-current focus:outline-solid ${
          editor.invalid ? "outline-2 outline-solid" : ""
        }`}
      />
      <Pencil
        aria-hidden="true"
        className="pointer-events-none absolute right-1 size-3 opacity-70"
      />
    </span>
  );
}

function StatusIcons() {
  return (
    <span className="flex items-center gap-1">
      <Signal className="size-3.5" strokeWidth={2.6} />
      <Wifi className="size-3.5" strokeWidth={2.6} />
      <BatteryFull className="size-4" strokeWidth={2.2} />
    </span>
  );
}

const PHONE_SIZE = "w-[18.5rem] sm:w-[20rem] aspect-[70.6/146.6]";

/**
 * An iPhone 15 Pro (real proportions) open on the pass in Apple Wallet, with other saved passes
 * stacked at the bottom. Decoration only: the pass inside carries the content.
 */
function PhoneFrame({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("Wallets.device");
  return (
    <div className="relative mx-auto w-fit">
      <span
        aria-hidden="true"
        className="absolute top-[18%] -left-[3px] h-7 w-[4px] rounded-l bg-device-metal"
      />
      <span
        aria-hidden="true"
        className="absolute top-[26%] -left-[3px] h-12 w-[4px] rounded-l bg-device-metal"
      />
      <span
        aria-hidden="true"
        className="absolute top-[29%] -right-[3px] h-20 w-[4px] rounded-r bg-device-metal"
      />
      <div
        className={`relative ${PHONE_SIZE} rounded-[3rem] bg-device-metal p-[3px] shadow-[0_40px_80px_-30px_rgb(36_29_50/0.6)]`}
      >
        <div className="h-full rounded-[2.85rem] bg-device-bezel p-[7px]">
          <div className="relative flex h-full flex-col overflow-hidden rounded-[2.45rem] bg-device font-[system-ui] text-device-foreground">
            <div
              aria-hidden="true"
              className="flex items-center justify-between px-7 pt-3.5 text-[0.72rem] font-semibold"
            >
              <span>{t("time")}</span>
              <StatusIcons />
            </div>
            <span
              aria-hidden="true"
              className="absolute top-2.5 left-1/2 h-[1.75rem] w-[32%] -translate-x-1/2 rounded-full bg-device-bezel"
            />
            <div aria-hidden="true" className="flex items-center justify-between px-4 pt-5">
              <span className="text-[0.8rem] font-semibold">{t("done")}</span>
              <span className="grid size-6 place-items-center rounded-full bg-device-foreground/15">
                <Ellipsis className="size-4" />
              </span>
            </div>
            <div className="relative z-10 px-3 pt-4">{children}</div>
            <div aria-hidden="true" className="absolute inset-x-3 -bottom-10 flex flex-col">
              <div className="h-16 rounded-2xl bg-accent" />
              <div className="-mt-12 h-16 rounded-2xl bg-primary-soft shadow-[0_-3px_8px_rgb(0_0_0/0.35)]" />
              <div className="-mt-12 h-16 rounded-2xl bg-device-matte shadow-[0_-3px_8px_rgb(0_0_0/0.35)]" />
            </div>
            <span
              aria-hidden="true"
              className="absolute bottom-2 left-1/2 z-10 h-[5px] w-28 -translate-x-1/2 rounded-full bg-device-foreground/80"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Live preview of the pass as Apple Wallet shows it (storeCard), field by field as pass-json.ts
 * builds it. Colours go in inline styles, so it renders after hydration only (strict CSP blocks
 * server-rendered style attributes). With `logo`, `reward` and `onPickStamp` it is also the
 * editor: the logo, the reward and the stamps are changed by tapping them.
 */
export function CardPreview({
  data,
  logo,
  reward,
  onPickStamp,
}: {
  readonly data: PreviewData;
  /** Replaces the logo, to change it in place. */
  readonly logo?: ReactNode;
  readonly reward?: RewardEditor;
  /** When given, every stamp before the last is a button to set its partial reward. */
  readonly onPickStamp?: (stamp: number) => void;
}) {
  const t = useTranslations("programs.preview");
  const hydrated = useHydrated();
  if (!hydrated) {
    return <Skeleton className={`mx-auto ${PHONE_SIZE} rounded-[3rem]`} />;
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
  const next = nextRewardOf(
    {
      stampsRequired: data.stampsRequired,
      rewardDescription: data.rewardDescription,
      milestones: data.milestones.filter((milestone) => milestone.stamp < data.stampsRequired),
    },
    SAMPLE_STAMPS,
  );
  const logoAlt = t("logoAlt", { name: data.businessName });

  return (
    <PhoneFrame>
      <div
        className="overflow-hidden rounded-xl shadow-[0_6px_18px_rgb(0_0_0/0.45)]"
        style={{ backgroundColor: background, color: foreground }}
        data-testid="preview-iphone"
      >
        <div className="flex min-h-14 items-center justify-between gap-2 px-3 py-2">
          <span className="flex min-w-0 items-center gap-2">
            {logo ??
              (data.logoUrl ? (
                // Remote PNG from the public brand-assets bucket; next/image adds nothing here.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.logoUrl}
                  alt={logoAlt}
                  className="h-9 w-auto max-w-24 object-contain"
                />
              ) : null)}
            <span className="truncate text-[0.95rem] font-semibold">{data.businessName}</span>
          </span>
          <PassField label={t("stamps")} color={label} align="right" fixed>
            <span className="text-lg leading-tight font-medium">
              {SAMPLE_STAMPS}/{data.stampsRequired}
            </span>
          </PassField>
        </div>
        <Strip
          data={data}
          background={background}
          foreground={foreground}
          gradient={gradient}
          onPickStamp={onPickStamp}
        />
        <div className="flex items-start gap-3 px-3 pt-2.5 pb-1">
          <div className="min-w-0 flex-1">
            <PassField label={t("reward")} color={label}>
              {reward ? (
                <RewardInput value={data.rewardDescription} editor={reward} label={t("reward")} />
              ) : (
                <span className="truncate text-sm">
                  {data.rewardDescription || t("rewardPlaceholder")}
                </span>
              )}
            </PassField>
          </div>
          {next.stamp < data.stampsRequired ? (
            <div className="max-w-[35%]" data-testid="preview-next-reward">
              <PassField label={t("nextReward", { stamp: next.stamp })} color={label}>
                <span className="block truncate text-sm">{next.reward}</span>
              </PassField>
            </div>
          ) : null}
          <PassField label={t("holder")} color={label} align="right">
            <span className="truncate text-sm whitespace-nowrap">{t("holderSample")}</span>
          </PassField>
        </div>
        <div className="grid justify-items-center px-3 pt-3 pb-4">
          <span className="grid size-28 place-items-center rounded-md bg-white text-black">
            <QrCode aria-hidden="true" className="size-24" strokeWidth={1.25} />
          </span>
        </div>
      </div>
    </PhoneFrame>
  );
}
