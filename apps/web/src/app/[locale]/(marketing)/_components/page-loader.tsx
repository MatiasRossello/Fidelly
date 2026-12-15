"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useIntro } from "./intro-context";

// Measured from navigation start, so fast loads still show the brand briefly.
const MIN_VISIBLE_MS = 1000;
const STAMPS = 5;

function whenPageLoaded(): Promise<void> {
  if (document.readyState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    window.addEventListener(
      "load",
      () => {
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Full-screen brand loader shown on the first paint (it is in the server HTML).
 * It leaves once the page and fonts are loaded. If JavaScript never runs,
 * a CSS animation hides it after a few seconds.
 */
export function PageLoader() {
  const t = useTranslations("Common");
  const { done, finish } = useIntro();

  useEffect(() => {
    let timer: number | undefined;
    let cancelled = false;
    void Promise.all([whenPageLoaded(), document.fonts.ready]).then(() => {
      if (cancelled) return;
      const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
      timer = window.setTimeout(finish, wait);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [finish]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {done ? null : (
          <motion.div
            key="page-loader"
            role="status"
            aria-live="polite"
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[60] grid animate-[page-loader-out_0.4s_ease_4s_forwards] place-items-center bg-background"
          >
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden="true" className="flex flex-col items-center">
              <motion.div
                animate={{ y: [0, -8, 0], rotate: [0, -4, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              >
                <Image
                  src="/brand/isotipo.png"
                  alt=""
                  width={80}
                  height={80}
                  preload
                  className="size-20 drop-shadow-xl"
                />
              </motion.div>
              <p className="mt-4 text-2xl font-extrabold tracking-tight">{t("brand")}</p>
              <div className="mt-5 flex gap-2.5">
                {Array.from({ length: STAMPS }, (_, index) => (
                  <span
                    key={index}
                    className="relative grid size-5 place-items-center rounded-full border-2 border-dashed border-primary/40"
                  >
                    <motion.span
                      className="absolute inset-[-2px] rounded-full bg-accent shadow-sm motion-reduce:hidden"
                      initial={{ scale: 0 }}
                      animate={{ scale: [0, 1.15, 1, 1, 0] }}
                      transition={{
                        duration: 2,
                        times: [0, 0.12, 0.2, 0.85, 1],
                        repeat: Infinity,
                        delay: index * 0.16,
                        ease: "easeOut",
                      }}
                    />
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
