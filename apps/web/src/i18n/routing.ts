import { defaultLocale, locales } from "@fidelly/domain";
import { defineRouting } from "next-intl/routing";

/**
 * Spanish is the default and has no URL prefix; English lives under /en (CLAUDE.md §1). The
 * browser's language is not used: the site always opens in Spanish, English is a choice.
 */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
  localeDetection: false,
});
