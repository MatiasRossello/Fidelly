import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import type { Locale } from "@fidelly/domain";

import { LegalPage } from "../_components/legal-page";

type PageProps = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Legal" });
  return { title: `${t("privacy.title")} · Fidelly`, robots: { index: false } };
}

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
