"use client";

import { contrastRatio, type StampIcon } from "@fidelly/domain";
import { Skeleton } from "@fidelly/ui/components/skeleton";
import { QrCode } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/components/use-hydrated";
import { stampIconComponents } from "./stamp-icon";

export interface PreviewData {
  readonly businessName: string;
  readonly programName: string;
  readonly stampsRequired: number;
  readonly rewardDescription: string;
  readonly design: {
    readonly backgroundColor: string;
    readonly foregroundColor: string;
    readonly labelColor: string;
    readonly stampIcon: StampIcon;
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

/** Google picks the text colour of a loyalty card from its background; we approximate it. */
function autoTextColor(background: string) {
  return contrastRatio("#FFFFFF", background) >= contrastRatio("#1F1F1F", background)
    ? "#FFFFFF"
    : "#1F1F1F";
}

function StampGrid({ data, color }: { readonly data: PreviewData; readonly color: string }) {
  const Icon = stampIconComponents[data.design.stampIcon];
  const total = Math.min(Math.max(data.stampsRequired, 0), 30);
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={`flex size-7 items-center justify-center rounded-full border ${index < SAMPLE_STAMPS ? "bg-accent text-accent-foreground" : ""}`}
          style={{ borderColor: color }}
        >
          {index < SAMPLE_STAMPS ? <Icon className="size-4" /> : null}
        </span>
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
 * Live preview of the pass, iPhone (storeCard) and Android (Google loyalty) style. Purely
 * visual: the real passes are built in Fase 2. Colours go in inline styles, so it renders
 * after hydration only (strict CSP blocks server-rendered style attributes).
 */
export function CardPreview({ data }: { readonly data: PreviewData }) {
  const t = useTranslations("programs.preview");
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <div className="grid gap-6 sm:grid-cols-2">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }
  const background = safeColor(data.design.backgroundColor, "#603BC2");
  const foreground = safeColor(data.design.foregroundColor, "#FFFFFF");
  const label = safeColor(data.design.labelColor, "#FFE08A");
  const androidText = autoTextColor(background);
  const progress = `${SAMPLE_STAMPS}/${data.stampsRequired}`;
  const logoAlt = t("logoAlt", { name: data.businessName });

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <figure className="grid gap-2">
        <figcaption className="text-sm font-medium text-muted-foreground">{t("iphone")}</figcaption>
        <div
          className="grid gap-4 rounded-2xl p-4 shadow-sm"
          style={{ backgroundColor: background, color: foreground }}
          data-testid="preview-iphone"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Logo url={data.logoUrl} label={logoAlt} />
              <span className="text-sm font-semibold">{data.businessName}</span>
            </span>
            <span className="text-right">
              <span
                className="block text-[0.65rem] font-semibold uppercase"
                style={{ color: label }}
              >
                {t("stamps")}
              </span>
              <span className="text-lg font-semibold">{progress}</span>
            </span>
          </div>
          {data.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.coverUrl} alt="" className="h-20 w-full rounded-lg object-cover" />
          ) : null}
          <StampGrid data={data} color={foreground} />
          <div className="grid gap-0.5">
            <span className="text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
              {t("reward")}
            </span>
            <span className="text-sm">{data.rewardDescription || t("rewardPlaceholder")}</span>
          </div>
          <div className="grid gap-0.5">
            <span className="text-[0.65rem] font-semibold uppercase" style={{ color: label }}>
              {t("program")}
            </span>
            <span className="text-sm font-semibold">
              {data.programName || t("namePlaceholder")}
            </span>
          </div>
          <div className="mx-auto flex size-28 items-center justify-center rounded-lg bg-white text-black">
            <QrCode aria-hidden="true" className="size-20" />
          </div>
        </div>
      </figure>

      <figure className="grid gap-2">
        <figcaption className="text-sm font-medium text-muted-foreground">
          {t("android")}
        </figcaption>
        <div
          className="grid gap-4 overflow-hidden rounded-3xl pb-4 shadow-sm"
          style={{ backgroundColor: background, color: androidText }}
          data-testid="preview-android"
        >
          <div className="flex items-center gap-2 px-4 pt-4">
            <Logo url={data.logoUrl} label={logoAlt} />
            <span className="text-sm">{data.businessName}</span>
          </div>
          <p className="px-4 text-xl font-semibold">{data.programName || t("namePlaceholder")}</p>
          <div className="grid gap-0.5 px-4">
            <span className="text-xs">{t("stamps")}</span>
            <span className="text-lg font-semibold">{progress}</span>
          </div>
          <div className="mx-auto flex size-28 items-center justify-center rounded-lg bg-white text-black">
            <QrCode aria-hidden="true" className="size-20" />
          </div>
          {data.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.coverUrl} alt="" className="h-24 w-full object-cover" />
          ) : null}
        </div>
      </figure>
    </div>
  );
}
