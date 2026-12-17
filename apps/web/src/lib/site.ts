import { paths } from "@/lib/paths";

/**
 * Public site constants.
 * [PENDIENTE] Domain: NEXT_PUBLIC_APP_URL points at [DOMINIO] once it is defined.
 */
export const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** The one public domain of the production site (the apex; `www.` redirects to it). */
export const productionUrl = "https://fidelly.com.ar";

/**
 * Origin that canonical, sitemap, robots and Open Graph point at. In production it is always
 * `productionUrl`, whatever NEXT_PUBLIC_APP_URL holds (it may still be the `*.vercel.app` alias);
 * previews and local runs keep using `siteUrl`.
 */
export const canonicalUrl = process.env.VERCEL_ENV === "production" ? productionUrl : siteUrl;

/** Routes the landing links to. */
export const appRoutes = {
  signup: paths.signUp,
  login: paths.login,
  privacy: "/privacidad",
  terms: "/terminos",
} as const;

/** Social profiles shown in the landing footer. */
export const socialLinks = {
  instagram: "https://www.instagram.com/fidelly.ar/",
} as const;

/** Anchors of the landing sections, shared by the navbar and the sections. */
export const sectionIds = {
  how: "como-funciona",
  features: "funciones",
  wallets: "wallets",
  pricing: "precios",
  faq: "preguntas",
} as const;

/**
 * Link to a landing section: a plain anchor on the home page, the home page plus the anchor
 * anywhere else (the pages of each business type share the navbar and the footer).
 */
export function sectionHref(id: string, where: { onHome: boolean; locale: string }): string {
  if (where.onHome) return `#${id}`;
  return `${where.locale === "en" ? "/en" : "/"}#${id}`;
}
