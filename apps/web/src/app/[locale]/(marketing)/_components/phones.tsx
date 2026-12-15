import {
  ArrowLeft,
  BatteryFull,
  Bell,
  ChevronRight,
  Ellipsis,
  EllipsisVertical,
  MapPin,
  Signal,
  Wifi,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/* Realistic phone mockups for the wallet previews. Only decoration: the pass inside carries the content. */

const PHONE_WIDTH = "w-[18rem] sm:w-[18.5rem]";

function StatusIcons() {
  return (
    <span className="flex items-center gap-1">
      <Signal className="size-3.5" strokeWidth={2.6} />
      <Wifi className="size-3.5" strokeWidth={2.6} />
      <BatteryFull className="size-4" strokeWidth={2.2} />
    </span>
  );
}

/**
 * iPhone 15 Pro: real body proportions (70.6 × 146.6 mm), thin bezels, titanium band,
 * Dynamic Island and the Apple Wallet pass view (dark).
 */
export function IPhone({ children }: { children: ReactNode }) {
  const t = useTranslations("Wallets.device");
  return (
    <div className={`relative ${PHONE_WIDTH}`}>
      {/* Side buttons: action + volume on the left, side button on the right */}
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
        className="absolute top-[35%] -left-[3px] h-12 w-[4px] rounded-l bg-device-metal"
      />
      <span
        aria-hidden="true"
        className="absolute top-[29%] -right-[3px] h-20 w-[4px] rounded-r bg-device-metal"
      />

      {/* Titanium band */}
      <div className="relative aspect-[70.6/146.6] rounded-[2.9rem] bg-device-metal p-[3px] shadow-[0_40px_80px_-30px_rgb(36_29_50/0.6)]">
        {/* Black bezel */}
        <div className="h-full rounded-[2.75rem] bg-device-bezel p-[7px]">
          {/* Screen */}
          <div className="relative flex h-full flex-col overflow-hidden rounded-[2.35rem] bg-device text-device-foreground">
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

            {/* Wallet pass view header */}
            <div aria-hidden="true" className="flex items-center justify-between px-4 pt-5">
              <span className="text-[0.8rem] font-semibold">{t("done")}</span>
              <span className="grid size-6 place-items-center rounded-full bg-device-foreground/15">
                <Ellipsis className="size-4" />
              </span>
            </div>

            <div className="px-3 pt-4">{children}</div>

            {/* Other saved passes, stacked at the bottom and cut by the screen edge, like in Apple Wallet */}
            <div aria-hidden="true" className="absolute inset-x-3 -bottom-10 flex flex-col">
              <div className="h-16 rounded-2xl bg-accent" />
              <div className="-mt-12 h-16 rounded-2xl bg-primary-soft shadow-[0_-3px_8px_rgb(0_0_0/0.35)]" />
              <div className="-mt-12 h-16 rounded-2xl bg-device-matte shadow-[0_-3px_8px_rgb(0_0_0/0.35)]" />
            </div>
            <span
              aria-hidden="true"
              className="absolute bottom-2 left-1/2 h-[5px] w-28 -translate-x-1/2 rounded-full bg-device-foreground/80"
            />
            {/* Soft glass reflection */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgb(255_255_255/0.08),transparent_35%)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel 8: real body proportions (70.8 × 150.5 mm), rounder corners, porcelain frame,
 * centered punch-hole camera and the Google Wallet pass view (light).
 */
export function AndroidPhone({ children }: { children: ReactNode }) {
  const t = useTranslations("Wallets.device");
  return (
    <div className={`relative ${PHONE_WIDTH}`}>
      {/* Power and volume, both on the right */}
      <span
        aria-hidden="true"
        className="absolute top-[20%] -right-[3px] h-10 w-[4px] rounded-r bg-device-porcelain-edge"
      />
      <span
        aria-hidden="true"
        className="absolute top-[31%] -right-[3px] h-20 w-[4px] rounded-r bg-device-porcelain-edge"
      />

      <div className="relative aspect-[70.8/150.5] rounded-[3rem] bg-device-porcelain p-[10px] ring-1 ring-device-porcelain-edge shadow-[0_40px_80px_-30px_rgb(36_29_50/0.6)]">
        <div className="relative flex h-full flex-col overflow-hidden rounded-[2.4rem] bg-device-light text-device-light-foreground">
          <div
            aria-hidden="true"
            className="flex items-center justify-between px-6 pt-3 text-[0.72rem] font-medium"
          >
            <span>{t("time")}</span>
            <StatusIcons />
          </div>
          <span
            aria-hidden="true"
            className="absolute top-3 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-device-bezel"
          />

          {/* Google Wallet app bar */}
          <div aria-hidden="true" className="flex items-center gap-3 px-4 pt-5">
            <ArrowLeft className="size-4.5" />
            <span className="text-[0.85rem] font-medium">{t("googleApp")}</span>
            <EllipsisVertical className="ml-auto size-4.5" />
          </div>

          <div className="px-3 pt-4">{children}</div>

          {/* Pass details list, like in Google Wallet */}
          <div aria-hidden="true" className="px-4 pt-3">
            <ul className="divide-y divide-device-light-foreground/10 rounded-2xl bg-device-light-foreground/[0.05]">
              <li className="flex items-center gap-3 px-3 py-2">
                <MapPin className="size-4 shrink-0 text-pass" />
                <span className="text-[0.72rem] font-medium">{t("location")}</span>
                <ChevronRight className="ml-auto size-4 text-device-light-foreground/50" />
              </li>
              <li className="flex items-center gap-3 px-3 py-2">
                <Bell className="size-4 shrink-0 text-pass" />
                <span className="text-[0.72rem] font-medium">{t("notifications")}</span>
                <span className="ml-auto text-[0.68rem] text-device-light-foreground/80">
                  {t("on")}
                </span>
              </li>
            </ul>
          </div>
          <span
            aria-hidden="true"
            className="mx-auto mt-auto mb-2.5 block h-1 w-24 rounded-full bg-device-light-foreground/70"
          />
        </div>
      </div>
    </div>
  );
}
