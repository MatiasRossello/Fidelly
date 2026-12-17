import type { MetadataRoute } from "next";

import { industries, industryPath } from "@/lib/industries";
import { absoluteUrl } from "@/lib/seo";

/** Date the public copy last changed: bump it when the landing or a business page changes. */
const CONTENT_UPDATED = new Date("2026-12-17");

/**
 * Public, indexable pages in both languages, each with its alternates. Privacy and terms stay
 * out while they are drafts (`noindex`).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { path: "/", priority: 1 },
    ...industries.map((industry) => ({ path: industryPath(industry), priority: 0.8 })),
  ];
  return pages.flatMap(({ path, priority }) =>
    (["es", "en"] as const).map((locale) => ({
      url: absoluteUrl(locale, path),
      lastModified: CONTENT_UPDATED,
      changeFrequency: "monthly" as const,
      priority: locale === "es" ? priority : priority * 0.9,
      alternates: {
        languages: {
          es: absoluteUrl("es", path),
          en: absoluteUrl("en", path),
          "x-default": absoluteUrl("es", path),
        },
      },
    })),
  );
}
