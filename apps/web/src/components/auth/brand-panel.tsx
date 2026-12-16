import { Gift, Stamp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Isotype } from "@/components/brand/isotype";

const SAMPLE_STAMPS = 7;
const SAMPLE_REQUIRED = 10;

/** A sample stamp card in the pass colours (the same in both themes). Decorative. */
function SampleCard({ name, label, reward }: { name: string; label: string; reward: string }) {
  return (
    <div className="grid w-72 gap-4 rounded-3xl bg-surface p-5 text-foreground shadow-raised">
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2 font-heading font-extrabold">
          <Isotype size={22} />
          {name}
        </span>
        <span className="text-right">
          <span className="block text-[0.65rem] font-bold tracking-wider text-muted-foreground uppercase">
            {label}
          </span>
          <span className="font-heading text-xl font-extrabold tabular-nums">
            {SAMPLE_STAMPS}/{SAMPLE_REQUIRED}
          </span>
        </span>
      </div>
      <ul className="grid grid-cols-5 gap-2">
        {Array.from({ length: SAMPLE_REQUIRED }, (_, index) => (
          <li
            key={index}
            className={`flex aspect-square items-center justify-center rounded-full ${
              index < SAMPLE_STAMPS
                ? "bg-accent text-accent-foreground"
                : "border-2 border-dashed border-border"
            }`}
          >
            {index < SAMPLE_STAMPS ? <Stamp className="size-4" /> : null}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{reward}</p>
    </div>
  );
}

/**
 * The brand side of the sign-in screens (desktop only): the promise, and a stamp card with the
 * moment it fills up. Purely decorative, hidden from assistive technology.
 */
export async function BrandPanel() {
  const t = await getTranslations("auth.brand");
  return (
    <aside
      aria-hidden="true"
      className="relative hidden overflow-hidden rounded-[2rem] bg-pass p-12 text-pass-foreground lg:flex lg:flex-col lg:justify-between"
    >
      <span className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-pass-foreground/10 blur-3xl" />
      <span className="pointer-events-none absolute -bottom-32 -left-20 size-96 rounded-full bg-pass-label/20 blur-3xl" />
      {/* The isotype, very large, coming out of the bottom right corner at an angle. */}
      <Isotype
        size={864}
        large
        className="pointer-events-none absolute -right-56 -bottom-64 size-[48rem] -rotate-[28deg] drop-shadow-2xl xl:-right-48 xl:-bottom-60 xl:size-[54rem]"
      />
      <div className="relative grid max-w-md gap-4">
        <p className="font-heading text-6xl leading-[0.95] font-extrabold tracking-tight xl:text-7xl">
          {t("headline")}
        </p>
        <p className="text-lg text-pass-muted">{t("body")}</p>
      </div>
      <div className="relative mt-10 mb-6 ml-6 self-start xl:ml-10">
        <div className="absolute -top-12 -left-8 z-20 flex items-center gap-3 rounded-2xl bg-device p-3 pr-5 text-device-foreground shadow-raised">
          <span className="flex size-9 items-center justify-center rounded-xl bg-pass-label text-accent-foreground">
            <Stamp className="size-5" />
          </span>
          <span className="grid">
            <span className="font-heading font-extrabold text-pass-label">{t("toastTitle")}</span>
            <span className="text-sm">{t("toastBody")}</span>
          </span>
        </div>
        <div className="absolute top-4 left-6 h-full w-72 rotate-6 rounded-3xl bg-surface/30" />
        <div className="relative z-10 -rotate-2">
          <SampleCard name={t("cardName")} label={t("cardLabel")} reward={t("cardReward")} />
        </div>
        <div className="absolute -right-8 -bottom-6 z-20 flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-accent-foreground shadow-raised">
          <Gift className="size-5" />
          <span className="grid">
            <span className="text-xs font-semibold">{t("rewardLabel")}</span>
            <span className="font-heading font-extrabold">{t("rewardName")}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
