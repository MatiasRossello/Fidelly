import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { industries, industryPath } from "@/lib/industries";
import { appRoutes, sectionHref, sectionIds, socialLinks } from "@/lib/site";

import { BrandLogo } from "./brand-logo";

const linkClass = "rounded text-sm text-muted-foreground transition-colors hover:text-foreground";

/** `onHome` is false on the pages of each business type: section links then go to the home. */
export function SiteFooter({ onHome = true }: { onHome?: boolean }) {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");
  const industry = useTranslations("Industries.items");
  const locale = useLocale();
  const href = (id: string) => sectionHref(id, { onHome, locale });
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border px-4 py-14 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div>
          <BrandLogo />
          <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">{t("tagline")}</p>
        </div>
        <nav aria-labelledby="footer-product">
          <h2 id="footer-product" className="text-sm font-bold">
            {t("product")}
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            <li>
              <a className={linkClass} href={href(sectionIds.how)}>
                {nav("how")}
              </a>
            </li>
            <li>
              <a className={linkClass} href={href(sectionIds.features)}>
                {nav("features")}
              </a>
            </li>
            <li>
              <a className={linkClass} href={href(sectionIds.pricing)}>
                {nav("pricing")}
              </a>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-industries">
          <h2 id="footer-industries" className="text-sm font-bold">
            {t("industries")}
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            {industries.map((item) => (
              <li key={item}>
                <Link
                  className={`${linkClass} inline-block first-letter:uppercase`}
                  href={industryPath(item)}
                >
                  {industry(`${item}.name`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-legal">
          <h2 id="footer-legal" className="text-sm font-bold">
            {t("legal")}
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            <li>
              <Link className={linkClass} href={appRoutes.privacy}>
                {t("privacy")}
              </Link>
            </li>
            <li>
              <Link className={linkClass} href={appRoutes.terms}>
                {t("terms")}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-social">
          <h2 id="footer-social" className="text-sm font-bold">
            {t("social")}
          </h2>
          <ul className="mt-4 flex flex-col gap-3">
            <li>
              <a
                className={`${linkClass} inline-flex items-center gap-2`}
                href={socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
                </svg>
                Instagram
                <span className="sr-only">{t("instagramHint", { handle: "@fidelly.ar" })}</span>
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-col gap-2 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>{t("rights", { year })}</p>
        <p>{t("madeIn")}</p>
      </div>
    </footer>
  );
}
