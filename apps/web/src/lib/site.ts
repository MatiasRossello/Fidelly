import { paths } from "@/lib/paths";

/**
 * Public site constants.
 * Production: NEXT_PUBLIC_APP_URL is https://fidelly.com.ar.
 */
export const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** Routes the landing links to. */
export const appRoutes = {
  signup: paths.signUp,
  login: paths.login,
  privacy: "/privacidad",
  terms: "/terminos",
} as const;

/** Anchors of the landing sections, shared by the navbar and the sections. */
export const sectionIds = {
  how: "como-funciona",
  features: "funciones",
  wallets: "wallets",
  pricing: "precios",
  faq: "preguntas",
} as const;
