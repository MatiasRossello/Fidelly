import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@fidelly/domain";

import { isIndustry } from "@/lib/industries";
import { ogImageSize, renderOgImage } from "@/server/og-image";

export const size = ogImageSize;
export const contentType = "image/png";
/** Fixed: image metadata is built without a locale (the page copy carries the language). */
export const alt = "Fidelly: tarjeta de sellos digital para tu rubro";

type ImageProps = { params: Promise<{ locale: Locale; rubro: string }> };

export default async function Image({ params }: ImageProps) {
  const { locale, rubro } = await params;
  if (!isIndustry(rubro)) notFound();
  const t = await getTranslations({ locale, namespace: "Industries" });
  return renderOgImage({ eyebrow: t(`items.${rubro}.badge`), title: t(`items.${rubro}.title`) });
}
