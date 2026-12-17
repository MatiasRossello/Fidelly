import type { Metadata } from "next";

import type { Locale } from "@fidelly/domain";

import { canonicalUrl } from "@/lib/site";

/** Public path of a page in a locale: Spanish has no prefix, English lives under /en. */
export function localizedPath(locale: Locale, path: string): string {
  if (locale === "es") return path;
  return path === "/" ? "/en" : `/en${path}`;
}

/** Absolute URL of a page, on the canonical domain. */
export function absoluteUrl(locale: Locale, path: string): string {
  const localized = localizedPath(locale, path);
  return localized === "/" ? canonicalUrl : `${canonicalUrl}${localized}`;
}

interface PageSeo {
  readonly locale: Locale;
  /** Path without the locale prefix, e.g. "/" or "/para/cafeterias". */
  readonly path: string;
  readonly title: string;
  readonly description: string;
}

/**
 * Metadata shared by the public pages: canonical, hreflang (with x-default in Spanish), Open
 * Graph and Twitter. The share image comes from the `opengraph-image` file of the route.
 */
export function publicPageMetadata({ locale, path, title, description }: PageSeo): Metadata {
  return {
    metadataBase: new URL(canonicalUrl),
    title: { absolute: title },
    description,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: {
        es: localizedPath("es", path),
        en: localizedPath("en", path),
        "x-default": localizedPath("es", path),
      },
    },
    openGraph: {
      type: "website",
      url: localizedPath(locale, path),
      siteName: "Fidelly",
      title,
      description,
      locale: locale === "en" ? "en_US" : "es_AR",
      alternateLocale: locale === "en" ? ["es_AR"] : ["en_US"],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
