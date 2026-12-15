import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "es",
  localePrefix: "as-needed",
  // Always Spanish at "/", whatever the browser language; English only at "/en".
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
