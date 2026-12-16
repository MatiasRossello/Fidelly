"use client";

import { useLocale } from "next-intl";

/**
 * Cloudflare Turnstile widget (implicit rendering). It adds a hidden `cf-turnstile-response`
 * field to the enclosing form; the server checks it (src/server/turnstile.ts). The script is
 * loaded by the page with the request's nonce (strict CSP).
 */
export function TurnstileWidget({ siteKey }: { readonly siteKey: string }) {
  const locale = useLocale();
  return (
    <div
      className="cf-turnstile min-h-16"
      data-sitekey={siteKey}
      data-theme="auto"
      data-language={locale === "en" ? "en" : "es"}
    />
  );
}

declare global {
  interface Window {
    turnstile?: { reset: (widget?: string) => void };
  }
}

/** Tokens are single use: after a failed submission the widget needs a new one. */
export function resetTurnstile(): void {
  window.turnstile?.reset();
}
