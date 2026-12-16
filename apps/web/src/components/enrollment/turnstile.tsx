"use client";

import { useLocale } from "next-intl";
import { useEffect, useRef } from "react";
import { TURNSTILE_SCRIPT_ID } from "@/lib/turnstile";

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, string>) => string | undefined;
  reset: (widget?: string) => void;
  remove: (widget: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile widget. It adds a hidden `cf-turnstile-response` field to the enclosing
 * form; the server checks it (src/server/turnstile.ts). Rendered explicitly once React owns the
 * container: with implicit rendering a script that loads before hydration lets React drop the
 * widget, and the form is left without a captcha.
 */
export function TurnstileWidget({ siteKey }: { readonly siteKey: string }) {
  const locale = useLocale();
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let widget: string | undefined;
    const render = () => {
      if (container.current === null || window.turnstile === undefined) return;
      widget = window.turnstile.render(container.current, {
        sitekey: siteKey,
        theme: "auto",
        language: locale === "en" ? "en" : "es",
      });
    };
    const script = document.getElementById(TURNSTILE_SCRIPT_ID);
    if (window.turnstile) render();
    else script?.addEventListener("load", render, { once: true });
    return () => {
      script?.removeEventListener("load", render);
      if (widget !== undefined) window.turnstile?.remove(widget);
    };
  }, [siteKey, locale]);

  return <div ref={container} className="min-h-16" />;
}

/** Tokens are single use: after a failed submission the widget needs a new one. */
export function resetTurnstile(): void {
  window.turnstile?.reset();
}
