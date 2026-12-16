import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { appRoutes, sectionIds } from "@/lib/site";

import { BrandLogo } from "./brand-logo";

const linkClass = "rounded text-sm text-muted-foreground transition-colors hover:text-foreground";

export function SiteFooter() {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border px-4 py-14 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[2fr_1fr_1fr]">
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
              <a className={linkClass} href={`#${sectionIds.how}`}>
                {nav("how")}
              </a>
            </li>
            <li>
              <a className={linkClass} href={`#${sectionIds.features}`}>
                {nav("features")}
              </a>
            </li>
            <li>
              <a className={linkClass} href={`#${sectionIds.pricing}`}>
                {nav("pricing")}
              </a>
            </li>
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
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-col gap-2 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>{t("rights", { year })}</p>
        <p>{t("madeIn")}</p>
      </div>
    </footer>
  );
}
