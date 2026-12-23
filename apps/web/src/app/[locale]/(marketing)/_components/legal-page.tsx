import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

import { BrandLogo } from "./brand-logo";

interface LegalSection {
  readonly title: string;
  readonly body: string;
}

/**
 * [PENDIENTE] Legal texts: drafts by section that a lawyer still has to review (FASES.md,
 * Fase 6; open points in docs/ESTADO.md). Not indexed until they are final.
 */
export function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const t = useTranslations("Legal");
  const sections = t.raw(`${doc}.sections`) as readonly LegalSection[];
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-4 py-16 sm:px-8 sm:py-24">
      <BrandLogo />
      <p className="mt-12 inline-flex rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">
        {t("draft")}
      </p>
      <h1 className="mt-5 text-4xl font-extrabold tracking-tight">{t(`${doc}.title`)}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{t("updated")}</p>
      <p className="mt-6 leading-7 text-muted-foreground">{t(`${doc}.body`)}</p>
      <div className="mt-8 grid gap-8">
        {sections.map((section) => (
          <section key={section.title} className="grid gap-2">
            <h2 className="text-xl font-extrabold">{section.title}</h2>
            <p className="leading-7 text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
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
