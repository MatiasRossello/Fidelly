"use client";

import { contrastRatio, stampRows } from "@fidelly/domain";
import { Skeleton } from "@fidelly/ui/components/skeleton";
import { Gift, ScanLine, UserRound, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/components/use-hydrated";
import type { PosterFormat, PosterInk } from "./poster-options";

export interface PosterData {
  readonly businessName: string;
  readonly branchName: string;
  readonly logoUrl: string | null;
  readonly brandPrimary: string;
  readonly program: { readonly stampsRequired: number; readonly reward: string } | null;
  readonly qrPng: string;
  readonly url: string;
}

const DEEP_PLUM = "#241D32";
/** Past this many the row of stamps would be too small to read on paper. */
const MAX_DRAWN_STAMPS = 12;

interface Palette {
  readonly band: string;
  readonly bandText: string;
  readonly reward: string;
  readonly rewardText: string;
}

/** Brand band with whichever text color reads on it (white or Deep Plum); grays for "bw". */
function paletteOf(ink: PosterInk, primary: string): Palette {
  if (ink === "bw") {
    return { band: "#FFFFFF", bandText: "#000000", reward: "#FFFFFF", rewardText: "#000000" };
  }
  const color = /^#[0-9a-f]{6}$/i.test(primary) ? primary : "#603BC2";
  const bandText =
    contrastRatio("#FFFFFF", color) >= contrastRatio(DEEP_PLUM, color) ? "#FFFFFF" : DEEP_PLUM;
  return { band: color, bandText, reward: "#FFE08A", rewardText: DEEP_PLUM };
}

const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

function Logo({ data, className }: { readonly data: PosterData; readonly className: string }) {
  return data.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={data.logoUrl} alt="" className={`bg-white object-contain ${className}`} />
  ) : (
    <span
      aria-hidden="true"
      className={`grid place-items-center bg-white font-extrabold text-[#241D32] ${className}`}
    >
      {data.businessName.charAt(0).toUpperCase()}
    </span>
  );
}

/** A4 or A5 poster: brand band, reward, stamps, QR and three steps. Sizes follow its width. */
function Poster({ data, ink }: { readonly data: PosterData; readonly ink: PosterInk }) {
  const t = useTranslations("branches.poster");
  const palette = paletteOf(ink, data.brandPrimary);
  const stamps = data.program ? Math.min(data.program.stampsRequired, MAX_DRAWN_STAMPS) : 0;
  const bw = ink === "bw";
  const steps = [
    { icon: ScanLine, text: t("stepScan") },
    { icon: UserRound, text: t("stepDetails") },
    { icon: Wallet, text: t("stepWallet") },
  ];
  return (
    <div className="flex size-full flex-col bg-white text-[#241D32] @container">
      <header
        className={`grid justify-items-center gap-[1.6cqw] px-[6cqw] pt-[6cqw] pb-[8cqw] text-center ${bw ? "border-b-[0.6cqw] border-black" : ""}`}
        style={{ backgroundColor: palette.band, color: palette.bandText }}
      >
        <Logo
          data={data}
          className={`size-[13cqw] rounded-[3cqw] p-[1cqw] text-[6.5cqw] ${bw ? "ring-[0.4cqw] ring-black" : "shadow-lg"}`}
        />
        <p className="text-[4cqw] font-bold">{data.businessName}</p>
        <h2 className="text-[7.6cqw] leading-[1.05] font-extrabold text-balance">
          {data.program ? t("headline") : t("headlineNoProgram")}
        </h2>
      </header>

      <div className="-mt-[5cqw] grid justify-items-center gap-[2.6cqw] px-[7cqw]">
        {data.program ? (
          <p
            className={`flex max-w-full items-center gap-[2cqw] rounded-full px-[5cqw] py-[2cqw] text-[4.6cqw] font-extrabold ${bw ? "border-[0.5cqw] border-black" : "shadow-md"}`}
            style={{ backgroundColor: palette.reward, color: palette.rewardText }}
          >
            <Gift aria-hidden="true" className="size-[5.5cqw] shrink-0" />
            <span className="truncate">
              {t("reward", { stamps: data.program.stampsRequired, reward: data.program.reward })}
            </span>
          </p>
        ) : null}
        {stamps > 0 ? (
          <div aria-hidden="true" className="grid justify-items-center gap-[1.6cqw]">
            {stampRows(stamps).map((count, row, rowsList) => (
              <div key={row} className="flex gap-[1.6cqw]">
                {Array.from({ length: count }, (_, column) => {
                  const last = row === rowsList.length - 1 && column === count - 1;
                  return last ? (
                    <span
                      key={column}
                      className={`grid size-[6cqw] place-items-center rounded-full ${bw ? "border-[0.4cqw] border-black" : ""}`}
                      style={{ backgroundColor: palette.reward, color: palette.rewardText }}
                    >
                      <Gift className="size-[3.4cqw]" />
                    </span>
                  ) : (
                    <span
                      key={column}
                      className="size-[6cqw] rounded-full border-[0.45cqw] border-dashed border-[#9a93a8]"
                    />
                  );
                })}
              </div>
            ))}
          </div>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={data.qrPng}
          alt={t("qrAlt")}
          className="aspect-square w-[42cqw] rounded-[3cqw] border-[0.5cqw] border-[#e6e1ef] bg-white p-[1.5cqw]"
        />
        <ol className="grid w-full grid-cols-3 gap-[2.5cqw]">
          {steps.map((step, index) => (
            <li key={step.text} className="grid justify-items-center gap-[1.2cqw] text-center">
              <span
                className={`grid size-[8cqw] place-items-center rounded-full ${bw ? "border-[0.4cqw] border-black" : ""}`}
                style={bw ? undefined : { backgroundColor: palette.band, color: palette.bandText }}
              >
                <step.icon aria-hidden="true" className="size-[4.2cqw]" />
              </span>
              <span className="text-[3.1cqw] leading-tight font-semibold">
                {index + 1}. {step.text}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <footer className="mt-auto grid justify-items-center gap-[0.6cqw] px-[6cqw] pt-[2cqw] pb-[4.5cqw] text-center">
        <p className="text-[2.8cqw]">
          {t("noCamera")} <span className="font-bold">{shortUrl(data.url)}</span>
        </p>
        <p className="text-[2.4cqw] text-[#62596F]">{data.branchName}</p>
      </footer>
    </div>
  );
}

/** One of the small cards of the "cards" sheet: to cut out and hand over with the receipt. */
function SmallCard({ data, ink }: { readonly data: PosterData; readonly ink: PosterInk }) {
  const t = useTranslations("branches.poster");
  const palette = paletteOf(ink, data.brandPrimary);
  const bw = ink === "bw";
  return (
    <div className="size-full border border-dashed border-[#9a93a8] bg-white text-[#241D32] @container">
      <div className="grid size-full grid-cols-[minmax(0,1fr)_34cqw] items-center gap-[4cqw] p-[5cqw]">
        <div className="grid min-w-0 grid-cols-1 content-center gap-[2.6cqw]">
          <div className="flex items-center gap-[2.5cqw]">
            <Logo
              data={data}
              className={`size-[12cqw] shrink-0 rounded-[2.5cqw] p-[0.8cqw] text-[6.5cqw] ${bw ? "ring-[0.4cqw] ring-black" : "ring-[0.4cqw] ring-[#e6e1ef]"}`}
            />
            <p className="line-clamp-2 min-w-0 text-[6cqw] leading-tight font-extrabold">
              {data.businessName}
            </p>
          </div>
          <p
            className={`rounded-[2.5cqw] px-[3cqw] py-[2cqw] text-[5.2cqw] leading-tight font-bold ${bw ? "border-[0.4cqw] border-black" : ""}`}
            style={bw ? undefined : { backgroundColor: palette.band, color: palette.bandText }}
          >
            {data.program
              ? t("reward", { stamps: data.program.stampsRequired, reward: data.program.reward })
              : t("headlineNoProgram")}
          </p>
          <p className="text-[3.9cqw] leading-snug">{t("cardHint")}</p>
          <p className="text-[3.3cqw] font-semibold break-all">{shortUrl(data.url)}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={data.qrPng} alt={t("qrAlt")} className="aspect-square w-full" />
      </div>
    </div>
  );
}

const CARDS_PER_SHEET = 8;

/**
 * The sign-up poster in the chosen format (CLAUDE.md §2.7). The brand color is the owner's, so
 * it renders after hydration: styles set from script are allowed by the strict CSP (§6.6).
 */
export function SignupPoster({
  data,
  format,
  ink,
}: {
  readonly data: PosterData;
  readonly format: PosterFormat;
  readonly ink: PosterInk;
}) {
  const hydrated = useHydrated();
  const sheet =
    format === "a5"
      ? "poster-sheet poster-a5 aspect-[148/210] max-w-sm"
      : format === "cards"
        ? "poster-sheet poster-cards aspect-[210/297] max-w-xl"
        : "poster-sheet poster-a4 aspect-[210/297] max-w-lg";
  if (!hydrated) return <Skeleton className={`mx-auto w-full rounded-xl ${sheet}`} />;
  return (
    <div
      data-testid="signup-poster"
      className={`mx-auto w-full overflow-hidden rounded-xl bg-white shadow-[var(--shadow-raised)] ring-1 ring-border print:rounded-none print:shadow-none print:ring-0 ${sheet}`}
    >
      {format === "cards" ? (
        <div className="grid size-full grid-cols-2 grid-rows-4">
          {Array.from({ length: CARDS_PER_SHEET }, (_, index) => (
            <SmallCard key={index} data={data} ink={ink} />
          ))}
        </div>
      ) : (
        <Poster data={data} ink={ink} />
      )}
    </div>
  );
}
