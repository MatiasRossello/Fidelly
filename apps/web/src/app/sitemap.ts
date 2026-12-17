import type { MetadataRoute } from "next";

import { canonicalUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: canonicalUrl,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: { es: canonicalUrl, en: `${canonicalUrl}/en` } },
    },
  ];
}
