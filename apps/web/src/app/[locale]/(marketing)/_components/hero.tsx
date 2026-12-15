"use client";

/*
 * Adapted from "Animated 3D Perspective Hero with Floating Glass Layers" by themeocean on 21st.dev
 * https://21st.dev/@themeocean/components/animated-3d-perspective-hero-with-floating-glass-layers
 * Changes: Motion (motion/react) instead of framer-motion, Fidelly tokens and copy (next-intl),
 * a wallet pass on the stage, brand "stacked cards" layers behind it, reduced-motion via MotionConfig.
 */

import { ArrowDown, ArrowRight, Check, WalletCards } from "lucide-react";
import {
  MotionConfig,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useTranslations } from "next-intl";
import type { PointerEvent, ReactNode } from "react";

import { Button } from "@fidelly/ui/components/button";

import { Link } from "@/i18n/navigation";
import { appRoutes, sectionIds } from "@/lib/site";

import { NearbyNotification, StampToast } from "./hero-widgets";
import { HeroBrand } from "./hero-brand";
import { useIntro } from "./intro-context";
import { HeroPass } from "./wallet-pass";

// How far the stage leans back when the pointer is in the middle.
const REST_TILT = 14;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Entrance animation; it waits for the page loader to leave (`start`). */
function rise(delay: number, start: boolean) {
  return {
    initial: { opacity: 0, y: 24 },
    animate: start ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.7, delay, ease: EASE_OUT },
  };
}

function bob(distance: number, duration: number) {
  return {
    animate: { y: [0, -distance, 0] },
    transition: { duration, repeat: Infinity, ease: "easeInOut" as const },
  };
}

/** Yellow highlighter stroke that draws itself under the highlighted phrase. */
function Highlight({ children, start }: { children: ReactNode; start: boolean }) {
  return (
    <span className="relative inline-block text-primary dark:text-accent">
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 300 24"
        preserveAspectRatio="none"
        className="absolute -bottom-1 left-0 -z-10 h-[0.42em] w-full text-accent sm:-bottom-2 dark:text-primary/20"
      >
        <motion.path
          d="M4 16 C 60 6, 140 4, 296 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={start ? { pathLength: 1 } : undefined}
          transition={{ duration: 0.9, delay: 0.75, ease: EASE_OUT }}
        />
      </motion.svg>
      {children}
    </span>
  );
}

export function Hero() {
  const t = useTranslations("Hero");
  const tNav = useTranslations("Nav");
  const reduced = useReducedMotion();
  const { done: start } = useIntro();

  // Pointer position over the hero, from -0.5 (left/top) to 0.5 (right/bottom).
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 110, damping: 18, mass: 0.7 });
  const y = useSpring(pointerY, { stiffness: 110, damping: 18, mass: 0.7 });

  // The stage tilts toward the pointer; closer layers move more, which sells the depth.
  const rotateX = useTransform(y, [-0.5, 0.5], [REST_TILT + 8, REST_TILT - 8]);
  const rotateY = useTransform(x, [-0.5, 0.5], [-10, 10]);
  const cardX = useTransform(x, [-0.5, 0.5], [8, -8]);
  const cardY = useTransform(y, [-0.5, 0.5], [5, -5]);
  const backX = useTransform(x, [-0.5, 0.5], [-14, 14]);
  const leftX = useTransform(x, [-0.5, 0.5], [28, -28]);
  const leftY = useTransform(y, [-0.5, 0.5], [16, -16]);
  const rightX = useTransform(x, [-0.5, 0.5], [46, -46]);
  const rightY = useTransform(y, [-0.5, 0.5], [26, -26]);

  // A soft glare on the pass follows the pointer too.
  const glareX = useTransform(x, [-0.5, 0.5], [0, 100]);
  const glareY = useTransform(y, [-0.5, 0.5], [0, 100]);
  const glare = useMotionTemplate`radial-gradient(520px circle at ${glareX}% ${glareY}%, rgb(255 255 255 / 0.18), transparent 60%)`;

  const handleMove = (event: PointerEvent<HTMLElement>) => {
    if (reduced || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
  };
  const handleLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="hero-title"
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className="relative isolate w-full overflow-hidden"
      >
        {/* Grid and brand glows */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_75%_55%_at_50%_25%,black,transparent)] [background-size:56px_56px] bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)]" />
          <div className="absolute top-0 left-1/2 h-96 w-[60rem] max-w-full -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute bottom-10 left-1/2 h-72 w-[46rem] max-w-full -translate-x-1/2 rounded-full bg-accent/30 blur-3xl dark:bg-accent/15" />
        </div>

        <div className="mx-auto flex min-h-svh w-full max-w-6xl flex-col items-center px-5 pt-20 pb-10 text-center sm:min-h-0 sm:px-8 sm:pt-40 sm:pb-28">
          <HeroBrand start={start} />

          <motion.span
            {...rise(0, start)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold shadow-sm sm:text-sm"
          >
            <WalletCards className="size-4 text-primary" aria-hidden="true" />
            {t("badge")}
          </motion.span>

          <motion.h1
            id="hero-title"
            {...rise(0.08, start)}
            className="mt-6 max-w-4xl text-[clamp(2.25rem,11vw,2.75rem)] leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl"
          >
            {t.rich("title", { hl: (chunks) => <Highlight start={start}>{chunks}</Highlight> })}
          </motion.h1>

          <motion.p
            {...rise(0.16, start)}
            className="mt-5 max-w-2xl text-base leading-7 text-pretty text-muted-foreground sm:mt-7 sm:text-lg sm:leading-8"
          >
            <span className="sm:hidden">{t("subtitleShort")}</span>
            <span className="hidden sm:inline">{t("subtitle")}</span>
          </motion.p>

          <motion.div
            {...rise(0.24, start)}
            className="mt-7 flex w-full flex-col items-center justify-center gap-1 sm:mt-9 sm:w-auto sm:flex-row sm:gap-3"
          >
            <Button asChild size="lg" className="group w-full sm:w-auto">
              <Link href={appRoutes.signup}>
                {t("primaryCta")}
                <ArrowRight
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary" className="hidden sm:inline-flex">
              <a href={`#${sectionIds.how}`}>{t("secondaryCta")}</a>
            </Button>
            <a
              href={`#${sectionIds.how}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground underline-offset-4 hover:underline sm:hidden"
            >
              {tNav("how")}
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          </motion.div>

          <motion.p
            {...rise(0.3, start)}
            className="mt-3 flex items-center gap-2 text-xs text-muted-foreground sm:mt-5 sm:text-sm"
          >
            <Check className="size-4 text-primary" aria-hidden="true" />
            {t("trust")}
          </motion.p>

          {/* ---------------- 3D stage ---------------- */}
          <motion.div
            {...rise(0.42, start)}
            role="img"
            aria-label={t("stageLabel")}
            className="relative mt-24 hidden w-full max-w-3xl sm:block"
            style={{ perspective: 1200 }}
          >
            <motion.div
              style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
              className="relative"
            >
              {/* Floor shadow */}
              <div
                aria-hidden="true"
                className="absolute inset-x-10 -bottom-8 h-16 rounded-full bg-primary/30 blur-3xl"
                style={{ transform: "translateZ(-80px)" }}
              />

              {/* Brand "stacked cards" layers behind the pass, like the isotype */}
              <motion.div
                aria-hidden="true"
                style={{ x: backX, z: -70, rotate: -7 }}
                className="absolute inset-0 translate-y-5 rounded-3xl bg-accent shadow-2xl shadow-accent/30"
              />
              <motion.div
                aria-hidden="true"
                style={{ x: backX, z: -35, rotate: 4 }}
                className="absolute inset-0 -translate-y-3 rounded-3xl border border-border bg-primary-soft"
              />

              {/* Main pass */}
              <motion.div
                style={{ x: cardX, y: cardY, z: 0 }}
                className="relative overflow-hidden rounded-3xl border border-pass-muted/30 shadow-[0_50px_100px_-30px_rgb(36_29_50/0.55)]"
              >
                <HeroPass />
                <motion.div
                  aria-hidden="true"
                  style={{ backgroundImage: glare }}
                  className="pointer-events-none absolute inset-0 motion-reduce:hidden"
                />
              </motion.div>

              {/* Left: nearby alert, mid depth */}
              <motion.div
                style={{ x: leftX, y: leftY, z: 90 }}
                className="absolute -bottom-24 left-0 z-10 origin-bottom-left scale-[0.72] text-left sm:-bottom-10 sm:-left-12 sm:scale-90 lg:-left-24 lg:scale-100"
              >
                <motion.div {...bob(9, 5.2)}>
                  <NearbyNotification />
                </motion.div>
              </motion.div>

              {/* Right: "+1 stamp", closest to the viewer */}
              <motion.div
                style={{ x: rightX, y: rightY, z: 140 }}
                className="absolute -top-5 right-5 z-10 origin-top-right scale-[0.72] text-left sm:-top-10 sm:-right-10 sm:scale-90 lg:-right-20 lg:scale-100"
              >
                <motion.div {...bob(12, 6.4)}>
                  <StampToast />
                </motion.div>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
