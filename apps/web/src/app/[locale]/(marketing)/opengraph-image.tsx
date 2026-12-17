import { getTranslations } from "next-intl/server";

import type { Locale } from "@fidelly/domain";

import { ogImageSize, renderOgImage } from "@/server/og-image";

export const size = ogImageSize;
export const contentType = "image/png";
/** Fixed: image metadata is built without a locale (the page copy carries the language). */
export const alt = "Fidelly: tarjetas de fidelización por sellos en Apple Wallet y Google Wallet";

export default async function Image({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Hero" });
  return renderOgImage({ eyebrow: t("badge"), title: t("title").replace(/<\/?hl>/g, "") });
}
