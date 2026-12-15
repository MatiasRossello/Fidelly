"use client";

import {
  Cake,
  ChartColumn,
  Check,
  Coffee,
  MapPin,
  Megaphone,
  ScanLine,
  Send,
  Store,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@fidelly/ui/lib/utils";

import { sectionIds } from "@/lib/site";

import { cssom } from "./cssom";
import { FeatureBackdrop } from "./feature-backdrops";
import { QrArt } from "./qr-art";
import { SectionHeading } from "./section-heading";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.25 } as const;

// One scanner cycle: scan, press "add stamp", show the result, reset.
const SCAN_LOOP = { duration: 4.4, repeat: Infinity, ease: "easeInOut" } as const;
const BEFORE_STAMP = { opacity: [1, 1, 0, 0, 1] };
const AFTER_STAMP = { opacity: [0, 0, 1, 1, 0] };
const STAMP_TIMES = [0, 0.48, 0.52, 0.92, 1];

/* ------------------------------------------------------------------ */
/* Visuals                                                             */
/* ------------------------------------------------------------------ */

function ScannerVisual() {
  const t = useTranslations("Features.visual");
  const card = useTranslations("Card");
  return (
    <div className="relative h-[21rem] w-48 overflow-hidden rounded-[2rem] border-[5px] border-device-frame bg-device shadow-2xl shadow-primary/25">
      <span className="absolute top-1.5 left-1/2 h-3.5 w-12 -translate-x-1/2 rounded-full bg-black" />
      <p className="px-3 pt-7 text-xs font-extrabold text-device-foreground">{t("scannerTitle")}</p>

      {/* Camera */}
      <div className="relative mx-2.5 mt-2 grid h-32 place-items-center rounded-xl bg-black/50">
        <div className="w-20 rounded-lg bg-white p-1.5">
          <QrArt seed={5} className="block h-auto w-full" />
        </div>
        {(
          [
            "top-2 left-2 border-t-2 border-l-2",
            "top-2 right-2 border-t-2 border-r-2",
            "bottom-2 left-2 border-b-2 border-l-2",
            "right-2 bottom-2 border-r-2 border-b-2",
          ] as const
        ).map((corner) => (
          <span
            key={corner}
            className={cn("absolute size-5 rounded-[4px] border-device-foreground", corner)}
          />
        ))}
        <motion.span
          className="absolute inset-x-4 h-0.5 rounded-full bg-primary shadow-[0_0_14px_2px_var(--primary)] motion-reduce:hidden"
          animate={{ top: ["15%", "85%", "15%"] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.span
          className="absolute top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[0.65rem] font-extrabold whitespace-nowrap text-accent-foreground shadow-lg"
          initial={{ opacity: 0 }}
          animate={AFTER_STAMP}
          transition={{ ...SCAN_LOOP, times: STAMP_TIMES }}
        >
          <Check className="size-3" strokeWidth={3} />
          {t("stampAdded")}
        </motion.span>
      </div>

      {/* Result sheet */}
      <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-3 text-foreground">
        <p className="text-[0.6rem] font-semibold text-muted-foreground">{t("scanned")}</p>
        <div className="mt-0.5 flex items-center justify-between">
          <span className="text-xs font-extrabold">{card("member")}</span>
          <span className="relative text-[0.65rem] font-bold text-primary">
            <motion.span animate={BEFORE_STAMP} transition={{ ...SCAN_LOOP, times: STAMP_TIMES }}>
              {card("progress", { count: 7, total: 10 })}
            </motion.span>
            <motion.span
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={AFTER_STAMP}
              transition={{ ...SCAN_LOOP, times: STAMP_TIMES }}
            >
              {card("progress", { count: 8, total: 10 })}
            </motion.span>
          </span>
        </div>
        <div className="mt-2 flex gap-1">
          {Array.from({ length: 10 }, (_, index) => (
            <span
              key={index}
              className="relative size-3 rounded-full border border-dashed border-primary/40"
            >
              {index < 7 ? <span className="absolute inset-[-1px] rounded-full bg-accent" /> : null}
              {index === 7 ? (
                <motion.span
                  className="absolute inset-[-1px] rounded-full bg-accent"
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 0, 1.3, 1, 0] }}
                  transition={{ ...SCAN_LOOP, times: [0, 0.48, 0.55, 0.62, 1] }}
                />
              ) : null}
            </span>
          ))}
        </div>
        <motion.span
          className="mt-3 block rounded-full bg-primary py-1.5 text-center text-[0.7rem] font-bold text-primary-foreground"
          animate={{ scale: [1, 1, 0.92, 1, 1] }}
          transition={{ ...SCAN_LOOP, times: [0, 0.4, 0.46, 0.52, 1] }}
        >
          {t("addStamp")}
        </motion.span>
        <span className="mt-1.5 block rounded-full border border-border py-1.5 text-center text-[0.7rem] font-bold text-muted-foreground">
          {t("redeem")}
        </span>
      </div>
    </div>
  );
}

function NearbyVisual() {
  const w = useTranslations("Widgets");
  return (
    <div className="relative h-48 w-64">
      {/* Shop pin with radar rings */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        {[0, 1, 2].map((ring) => (
          <motion.span
            key={ring}
            className="absolute top-1/2 left-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary motion-reduce:hidden"
            initial={{ scale: 0.6, opacity: 0.6 }}
            animate={{ scale: 2.6, opacity: 0 }}
            transition={{ duration: 2.4, repeat: Infinity, delay: ring * 0.8, ease: "easeOut" }}
          />
        ))}
        <span className="relative grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40">
          <MapPin className="size-6" />
        </span>
      </div>

      {/* Lock-screen notification dropping in */}
      <motion.div
        className="absolute inset-x-0 top-0 rounded-2xl border border-border bg-surface-elevated p-2.5 shadow-xl"
        initial={{ y: -12, opacity: 0 }}
        animate={{ y: [-12, 0, 0, -12], opacity: [0, 1, 1, 0] }}
        transition={{
          duration: 4.5,
          times: [0, 0.12, 0.85, 1],
          repeat: Infinity,
          repeatDelay: 0.5,
        }}
      >
        <div className="flex items-center gap-1.5 text-[0.6rem] font-medium tracking-wide text-muted-foreground uppercase">
          <Image
            src="/brand/isotipo.png"
            alt=""
            width={16}
            height={16}
            className="size-4 rounded"
          />
          {w("nearbyApp")}
          <span className="ml-auto normal-case">{w("nearbyTime")}</span>
        </div>
        <p className="mt-1 text-xs font-bold">{w("nearbyTitle")}</p>
        <p className="text-[0.7rem] leading-4 text-muted-foreground">{w("nearbyBody")}</p>
      </motion.div>
    </div>
  );
}

// Fixed confetti so server and client render the same thing.
const CONFETTI = [
  { left: "6%", delay: 0, color: "bg-primary", rotate: 160 },
  { left: "18%", delay: 1.1, color: "bg-pass-label", rotate: -120 },
  { left: "30%", delay: 0.5, color: "bg-primary-soft-foreground", rotate: 200 },
  { left: "44%", delay: 1.6, color: "bg-primary", rotate: -180 },
  { left: "58%", delay: 0.3, color: "bg-pass-label", rotate: 140 },
  { left: "70%", delay: 1.3, color: "bg-primary-soft-foreground", rotate: -160 },
  { left: "82%", delay: 0.8, color: "bg-primary", rotate: 190 },
  { left: "93%", delay: 1.9, color: "bg-pass-label", rotate: -140 },
] as const;

function BirthdayVisual() {
  const t = useTranslations("Features.visual");
  return (
    <div className="relative h-44 w-72">
      {CONFETTI.map(({ left, delay, color, rotate }) => (
        <motion.span
          key={left}
          className={cn("absolute top-0 h-2.5 w-1.5 rounded-sm motion-reduce:hidden", color)}
          ref={cssom({ left })}
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: [-10, 170], opacity: [0, 1, 1, 0], rotate: [0, rotate] }}
          transition={{ duration: 2.8, delay, repeat: Infinity, ease: "easeIn" }}
        />
      ))}
      <motion.div
        className="absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-2xl bg-pass p-3.5 shadow-xl shadow-primary/20"
        animate={{ rotate: [-2, 2, -2] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pass-label text-accent-foreground">
            <Cake className="size-5" strokeWidth={2.2} />
          </span>
          <div>
            <p className="text-sm font-extrabold text-pass-foreground">{t("birthdayTitle")}</p>
            <p className="text-[0.7rem] leading-4 text-pass-muted">{t("birthdayBody")}</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// Relative bar heights: an illustration, not real data.
const BAR_HEIGHTS = [38, 52, 44, 63, 74, 100, 82] as const;
const PEAK_DAY = 5;

function StatsVisual() {
  const t = useTranslations("Features.visual");
  const days = t("days").split(",");
  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-4 shadow-xl shadow-primary/10">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold">{t("statsLabel")}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.65rem] font-bold text-primary-soft-foreground">
          <TrendingUp className="size-3" strokeWidth={2.6} />
          {t("statsTrend")}
        </span>
      </div>
      <div className="mt-4 flex h-28 items-end gap-2.5">
        {BAR_HEIGHTS.map((height, index) => (
          <motion.span
            key={index}
            className={cn(
              "flex-1 origin-bottom rounded-t-md",
              index === PEAK_DAY ? "bg-primary" : "bg-primary-soft dark:bg-primary/35",
            )}
            ref={cssom({ height: `${height}%` })}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.8, delay: 0.2 + index * 0.08, ease: EASE_OUT }}
          />
        ))}
      </div>
      <div className="mt-2 flex gap-2.5">
        {days.map((day, index) => (
          <span
            key={`${day}-${index}`}
            className={cn(
              "flex-1 text-center text-[0.65rem] font-semibold",
              index === PEAK_DAY ? "text-primary" : "text-muted-foreground",
            )}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}

const TYPE_LOOP = { duration: 5, repeat: Infinity, ease: "linear" } as const;

function CampaignVisual() {
  const t = useTranslations("Features.visual");
  return (
    <div className="w-64 rounded-2xl border border-border bg-surface p-3.5 shadow-xl shadow-primary/10">
      <p className="flex items-center gap-1.5 text-[0.65rem] font-semibold text-muted-foreground">
        <Users className="size-3.5 text-primary" />
        {t("campaignTo")}
      </p>
      <div className="mt-2.5 rounded-xl bg-muted px-3 py-2.5">
        <motion.p
          className="text-sm font-semibold whitespace-nowrap"
          initial={{ clipPath: "inset(0 100% 0 0)" }}
          animate={{
            clipPath: [
              "inset(0 100% 0 0)",
              "inset(0 0% 0 0)",
              "inset(0 0% 0 0)",
              "inset(0 100% 0 0)",
            ],
          }}
          transition={{ ...TYPE_LOOP, times: [0, 0.45, 0.92, 1] }}
        >
          {t("campaignMessage")}
        </motion.p>
      </div>
      <div className="mt-3 flex items-center justify-end">
        <motion.span
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[0.7rem] font-bold text-primary-foreground"
          animate={{ scale: [1, 1, 0.9, 1.06, 1, 1] }}
          transition={{ ...TYPE_LOOP, times: [0, 0.5, 0.54, 0.6, 0.66, 1] }}
        >
          <motion.span
            className="inline-flex"
            animate={{ x: [0, 0, 6, 0, 0], opacity: [1, 1, 0, 1, 1] }}
            transition={{ ...TYPE_LOOP, times: [0, 0.54, 0.6, 0.66, 1] }}
          >
            <Send className="size-3" strokeWidth={2.6} />
          </motion.span>
          {t("campaignSent")}
        </motion.span>
      </div>
    </div>
  );
}

function BranchesVisual() {
  const t = useTranslations("Features.visual");
  const branches = t("branchesList").split(",");
  return (
    <ul className="flex w-full max-w-sm flex-col gap-2.5">
      {branches.map((branch, index) => {
        const open = index !== branches.length - 1;
        return (
          <motion.li
            key={branch}
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-2.5 shadow-sm"
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.6, delay: 0.15 + index * 0.12, ease: EASE_OUT }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
              <Coffee className="size-4" />
            </span>
            <span className="text-sm font-bold">{branch}</span>
            <span
              className={cn(
                "ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold",
                open
                  ? "bg-primary-soft text-primary-soft-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <span className="relative flex size-1.5">
                {open ? (
                  <span className="absolute inset-0 rounded-full bg-primary motion-safe:animate-ping" />
                ) : null}
                <span
                  className={cn(
                    "relative size-1.5 rounded-full",
                    open ? "bg-primary" : "bg-muted-foreground",
                  )}
                />
              </span>
              {open ? t("open") : t("closed")}
            </span>
          </motion.li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Showcase: feature tabs on one side, a big animated stage on the other */
/* ------------------------------------------------------------------ */

type FeatureKey = "scanner" | "nearby" | "birthday" | "stats" | "campaigns" | "branches";

type Feature = {
  key: FeatureKey;
  Icon: LucideIcon;
  Visual: () => ReactNode;
  /** Extra scale for small visuals so they fill the stage on bigger screens. */
  stageClassName?: string;
  reward?: boolean;
};

const FEATURES: [Feature, ...Feature[]] = [
  {
    key: "scanner",
    Icon: ScanLine,
    Visual: ScannerVisual,
    stageClassName: "scale-90 sm:scale-110 lg:scale-125",
  },
  { key: "nearby", Icon: MapPin, Visual: NearbyVisual, stageClassName: "sm:scale-125" },
  {
    key: "birthday",
    Icon: Cake,
    Visual: BirthdayVisual,
    stageClassName: "sm:scale-125",
    reward: true,
  },
  { key: "stats", Icon: ChartColumn, Visual: StatsVisual, stageClassName: "sm:scale-110" },
  { key: "campaigns", Icon: Megaphone, Visual: CampaignVisual, stageClassName: "sm:scale-125" },
  { key: "branches", Icon: Store, Visual: BranchesVisual, stageClassName: "sm:scale-110" },
];

const PANEL_ID = "features-panel";
const tabId = (key: FeatureKey) => `features-tab-${key}`;
const FIRST_FEATURE = FEATURES[0];
const STEP_VH = 55;

export function Features() {
  const t = useTranslations("Features");
  const items = useTranslations("Features.items");

  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // The showcase stays pinned while the page scrolls through one step per feature.
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const stepProgress = useTransform(scrollYProgress, (value) => {
    const position = value * FEATURES.length;
    return Math.min(1, Math.max(0, position - Math.min(FEATURES.length - 1, Math.floor(position))));
  });
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const index = Math.min(FEATURES.length - 1, Math.max(0, Math.floor(value * FEATURES.length)));
    setActive((previous) => (previous === index ? previous : index));
  });

  const current = FEATURES[active] ?? FIRST_FEATURE;

  // Track height through the CSSOM: the strict CSP blocks server-rendered style attributes.
  useEffect(() => {
    trackRef.current?.style.setProperty("height", `${FEATURES.length * STEP_VH}svh`);
  }, []);

  /** Scrolls the page to the middle of a feature's step. */
  function goTo(index: number, focus = false) {
    const next = (index + FEATURES.length) % FEATURES.length;
    const track = trackRef.current;
    if (track) {
      const top = track.getBoundingClientRect().top + window.scrollY;
      const range = track.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: top + ((next + 0.5) / FEATURES.length) * range,
        // The section is pinned, so jumping only swaps the content (which has its own transition).
        behavior: "instant",
      });
    }
    setActive(next);
    if (focus) tabRefs.current[next]?.focus({ preventScroll: true });
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const moves: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: FEATURES.length - 1,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    goTo(target, true);
  }

  return (
    <section
      id={sectionIds.features}
      aria-labelledby="features-title"
      className="bg-primary-soft/40 px-4 pt-24 sm:px-8 sm:pt-32 dark:bg-surface/40"
    >
      <SectionHeading
        id="features-title"
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {/* Scroll track: its height sets how much scrolling each feature takes */}
      <div ref={trackRef} className="relative">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
          <div className="mx-auto grid w-full max-w-6xl gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
            {/* Feature list: a row of icons on phones, a full list on desktop */}
            <div
              role="tablist"
              aria-label={t("showcase.tabsLabel")}
              className="order-2 flex justify-between gap-1.5 lg:order-1 lg:flex-col lg:justify-center"
            >
              {FEATURES.map(({ key, Icon, reward }, index) => {
                const selected = index === active;
                return (
                  <button
                    key={key}
                    ref={(node) => {
                      tabRefs.current[index] = node;
                    }}
                    type="button"
                    role="tab"
                    id={tabId(key)}
                    aria-selected={selected}
                    aria-controls={PANEL_ID}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => {
                      goTo(index);
                    }}
                    onKeyDown={(event) => {
                      onTabKeyDown(event, index);
                    }}
                    className={cn(
                      "relative overflow-hidden rounded-2xl border p-1.5 text-left transition-[background-color,border-color,box-shadow] duration-300 lg:w-full lg:p-4 lg:px-5",
                      selected
                        ? "border-border bg-surface shadow-lg shadow-primary/10"
                        : "border-transparent hover:bg-surface/70",
                    )}
                  >
                    <span className="flex items-center gap-3.5">
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-300",
                          selected
                            ? reward
                              ? "bg-accent text-accent-foreground"
                              : "bg-primary text-primary-foreground"
                            : "bg-primary-soft text-primary-soft-foreground",
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="sr-only text-lg font-extrabold lg:not-sr-only">
                        {items(`${key}.title`)}
                      </span>
                    </span>

                    {/* The description is read from the panel; here it is only visual. */}
                    <AnimatePresence initial={false}>
                      {selected ? (
                        <motion.span
                          aria-hidden="true"
                          className="hidden overflow-hidden lg:block"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.35, ease: EASE_OUT }}
                        >
                          <span className="block pt-2 pl-[3.375rem] leading-7 text-muted-foreground">
                            {items(`${key}.body`)}
                          </span>
                        </motion.span>
                      ) : null}
                    </AnimatePresence>

                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-primary/10"
                      >
                        <motion.span
                          className="block h-full origin-left bg-primary"
                          style={{ scaleX: stepProgress }}
                        />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Active feature text, only on phones (desktop shows it in the list) */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.key}
                aria-hidden="true"
                className="order-3 min-h-[7.5rem] px-1 lg:hidden"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <p className="text-lg font-extrabold">{items(`${current.key}.title`)}</p>
                <p className="mt-1 leading-7 text-muted-foreground">
                  {items(`${current.key}.body`)}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Stage */}
            <div
              role="tabpanel"
              id={PANEL_ID}
              aria-labelledby={tabId(current.key)}
              className={cn(
                "relative order-1 grid h-[23rem] place-items-center overflow-hidden rounded-[2rem] border transition-colors duration-500 sm:h-[26rem] lg:order-2 lg:h-[min(34rem,calc(100svh-8rem))]",
                current.reward
                  ? "border-accent bg-accent-soft dark:bg-surface-elevated/40"
                  : "border-border bg-primary-soft/60 dark:bg-surface-elevated/40",
              )}
            >
              {/* Themed 3D scene behind each feature */}
              <AnimatePresence initial={false}>
                <motion.div
                  key={current.key}
                  aria-hidden="true"
                  className="absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6 }}
                >
                  <FeatureBackdrop kind={current.key} />
                </motion.div>
              </AnimatePresence>
              <div
                aria-hidden="true"
                className={cn(
                  "absolute top-1/2 left-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-colors duration-500",
                  current.reward ? "bg-accent/40" : "bg-background/60",
                )}
              />

              <p className="sr-only">{items(`${current.key}.body`)}</p>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.key}
                  aria-hidden="true"
                  className="relative flex w-full justify-center px-6"
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -16, scale: 0.98 }}
                  transition={{ duration: 0.4, ease: EASE_OUT }}
                >
                  <div className={cn("flex w-full justify-center", current.stageClassName)}>
                    <current.Visual />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
