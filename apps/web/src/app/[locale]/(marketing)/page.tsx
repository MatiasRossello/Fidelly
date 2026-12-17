import type { Locale } from "@fidelly/domain";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { publicPageMetadata } from "@/lib/seo";
import { canonicalUrl, socialLinks } from "@/lib/site";

import { Faq, faqQuestions } from "./_components/faq";
import { IndustriesSection } from "./_components/industries-section";
import { faqPageSchema, StructuredData } from "./_components/structured-data";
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
  return publicPageMetadata({
    locale,
    path: "/",
    title: t("title"),
    description: t("description"),
  });
}

export default async function LandingPage({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Common" });
  const meta = await getTranslations({ locale, namespace: "Metadata" });
  const faq = await getTranslations({ locale, namespace: "Faq" });
  const homeUrl = locale === "en" ? `${canonicalUrl}/en` : canonicalUrl;

  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${canonicalUrl}/#organization`,
      name: "Fidelly",
      url: canonicalUrl,
      logo: `${canonicalUrl}/brand/app-512.png`,
      sameAs: [socialLinks.instagram],
      areaServed: "AR",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Fidelly",
      url: homeUrl,
      inLanguage: locale === "en" ? "en" : "es-AR",
      publisher: { "@id": `${canonicalUrl}/#organization` },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Fidelly",
      url: homeUrl,
      description: meta("description"),
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      publisher: { "@id": `${canonicalUrl}/#organization` },
    },
    faqPageSchema(
      faqQuestions.map((key) => ({
        question: faq(`items.${key}.q`),
        answer: faq(`items.${key}.a`),
      })),
    ),
  ];

  return (
    <>
      {structured.map((data) => (
        <StructuredData key={data["@type"]} data={data} />
      ))}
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
        <IndustriesSection />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
