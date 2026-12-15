import { z } from "zod";

/** Supported languages (CLAUDE.md §1). Spanish is the default. */
export const locales = ["es", "en"] as const;
export const defaultLocale = "es";

export const localeSchema = z.enum(locales);
export type Locale = z.infer<typeof localeSchema>;
