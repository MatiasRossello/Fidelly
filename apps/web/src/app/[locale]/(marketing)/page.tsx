import type { Locale } from "@fidelly/domain";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { canonicalUrl } from "@/lib/site";

import { Faq } from "./_components/faq";
import { Features } from "./_components/features";
import { FinalCta } from "./_components/final-cta";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";
import { Navbar } from "./_components/navbar";
import { Pricing } from "./_components/pricing";
import { SiteFooter } from "./_components/site-footer";
import { Wallets } from "./_components/wallets";

type PageProps = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    metadataBase: new URL(canonicalUrl),
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: locale === "en" ? "/en" : "/",
      languages: { es: "/", en: "/en" },
    },
    openGraph: {
      type: "website",
      url: locale === "en" ? "/en" : "/",
      siteName: "Fidelly",
      title: t("title"),
      description: t("description"),
      locale: locale === "en" ? "en_US" : "es_AR",
      images: [{ url: "/brand/og.png", width: 2090, height: 710, alt: t("ogAlt") }],
    },
    twitter: { card: "summary_large_image", title: t("title"), description: t("description") },
  };
}

export default function LandingPage() {
  const t = useTranslations("Common");

  return (
    <>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("skipToContent")}
      </a>
      <Navbar />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <Hero />
        <HowItWorks />
        <Features />
        <Wallets />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
