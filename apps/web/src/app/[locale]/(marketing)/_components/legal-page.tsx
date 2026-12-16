import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

import { BrandLogo } from "./brand-logo";

/** [PENDIENTE] Legal texts, to be written with a lawyer before launch. */
export function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const t = useTranslations("Legal");
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-4 py-16 sm:px-8 sm:py-24">
      <BrandLogo />
      <p className="mt-12 inline-flex rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">
        {t("draft")}
      </p>
      <h1 className="mt-5 text-4xl font-extrabold tracking-tight">{t(`${doc}.title`)}</h1>
      <p className="mt-6 leading-7 text-muted-foreground">{t(`${doc}.body`)}</p>
      <Link
        href="/"
        className="mt-10 inline-flex items-center gap-2 rounded-full font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
    </main>
  );
}
