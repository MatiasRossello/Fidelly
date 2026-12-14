import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use } from "react";

import type { Locale } from "@/i18n/routing";

import { LegalPage } from "../_components/legal-page";

type PageProps = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Legal" });
  return { title: `${t("privacy.title")} · Fidelly`, robots: { index: false } };
}

export default function PrivacyPage({ params }: PageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);
  return <LegalPage doc="privacy" />;
}
