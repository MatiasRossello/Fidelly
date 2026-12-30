import { BatteryFull, Signal, Wifi } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

function StatusIcons() {
  return (
    <span className="flex items-center gap-1">
      <Signal className="size-3.5" strokeWidth={2.6} />
      <Wifi className="size-3.5" strokeWidth={2.6} />
      <BatteryFull className="size-4" strokeWidth={2.2} />
    </span>
  );
}

export const IPHONE_SIZE = "w-[18.5rem] sm:w-[20rem] aspect-[70.6/146.6]";

/**
 * The panel's iPhone 15 Pro (real proportions): body, Dynamic Island, status bar and home
 * indicator. `wallpaper` is drawn behind everything; `children` is the screen under the status bar.
 */
export function IPhoneFrame({
  wallpaper,
  children,
}: {
  readonly wallpaper?: ReactNode;
  readonly children: ReactNode;
}) {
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
        className={`relative ${IPHONE_SIZE} rounded-[3rem] bg-device-metal p-[3px] shadow-[0_40px_80px_-30px_rgb(36_29_50/0.6)]`}
      >
        <div className="h-full rounded-[2.85rem] bg-device-bezel p-[7px]">
          <div className="relative isolate flex h-full flex-col overflow-hidden rounded-[2.45rem] bg-device font-[system-ui] text-device-foreground">
            {wallpaper}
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
            {children}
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
