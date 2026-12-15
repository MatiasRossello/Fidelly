import { defaultLocale, locales } from "@fidelly/domain";
import { defineRouting } from "next-intl/routing";

/** Spanish is the default and has no URL prefix; English lives under /en (CLAUDE.md §1). */
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
});
