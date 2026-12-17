"use client";

import { Button } from "@fidelly/ui/components/button";
import { AppWindow, CircleCheck, Download, MonitorDown, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { useInstallPrompt } from "@/lib/install-prompt";

type Browser = "chromium" | "safari" | "ios" | "firefox" | "other";

/** Which steps to show when the browser makes no offer of its own. */
function browserOf(userAgent: string): Browser {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  if (/Firefox\//.test(userAgent)) return "firefox";
  if (/Edg\/|Chrome\//.test(userAgent)) return "chromium";
  if (/Safari\//.test(userAgent)) return "safari";
  return "other";
}

const noSubscription = () => () => undefined;

function Benefit({
  icon: Icon,
  children,
}: {
  readonly icon: typeof AppWindow;
  readonly children: string;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground"
      >
        <Icon className="size-4" />
      </span>
      <span className="pt-1 text-sm">{children}</span>
    </li>
  );
}

/** Ajustes → Instalar app: the browser's install offer when it has one, its steps otherwise. */
export function InstallApp() {
  const t = useTranslations("settings.app");
  const { state, install } = useInstallPrompt();
  const browser = useSyncExternalStore(
    noSubscription,
    () => browserOf(navigator.userAgent),
    () => null,
  );

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-start">
      <div className="grid gap-5">
        <ul className="grid gap-3">
          <Benefit icon={AppWindow}>{t("benefitWindow")}</Benefit>
          <Benefit icon={MonitorDown}>{t("benefitShortcut")}</Benefit>
          <Benefit icon={RefreshCw}>{t("benefitUpdates")}</Benefit>
        </ul>
        <div aria-live="polite" className="grid gap-3">
          {state === "standalone" || state === "installed" ? (
            <p className="flex items-start gap-2 rounded-xl border border-primary/40 bg-primary-soft px-4 py-3 text-primary-soft-foreground">
              <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              {state === "standalone" ? t("standalone") : t("installed")}
            </p>
          ) : state === "available" ? (
            <Button size="lg" className="h-12 w-full sm:w-fit" onClick={() => void install()}>
              <Download aria-hidden="true" />
              {t("install")}
            </Button>
          ) : browser === null ? null : (
            <div className="grid gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-3">
              <p className="font-semibold">{t("manualTitle")}</p>
              <p className="text-sm text-muted-foreground">{t(`steps.${browser}`)}</p>
            </div>
          )}
        </div>
      </div>
      <figure
        aria-hidden="true"
        className="hidden w-60 overflow-hidden rounded-xl border border-border bg-background shadow-[var(--shadow-raised)] md:block"
      >
        <div className="flex items-center gap-1.5 border-b border-border bg-surface-elevated px-3 py-2">
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/app-192.png" alt="" className="ml-2 size-4 rounded" />
          <span className="text-xs font-semibold">Fidelly</span>
        </div>
        <div className="grid grid-cols-[3rem_1fr] gap-2 p-3">
          <div className="grid content-start gap-1.5">
            <span className="h-2 rounded bg-primary/70" />
            <span className="h-2 rounded bg-border" />
            <span className="h-2 rounded bg-border" />
            <span className="h-2 rounded bg-border" />
          </div>
          <div className="grid gap-2">
            <span className="h-10 rounded-lg bg-primary-soft" />
            <div className="grid grid-cols-2 gap-2">
              <span className="h-8 rounded-lg bg-accent-soft" />
              <span className="h-8 rounded-lg bg-surface-elevated" />
            </div>
          </div>
        </div>
      </figure>
    </div>
  );
}
