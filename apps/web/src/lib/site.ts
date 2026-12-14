/**
 * Public site constants.
 * [PENDIENTE] Domain: set NEXT_PUBLIC_SITE_URL once [DOMINIO] is defined.
 */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Panel routes. [PENDIENTE] They are built in Fase 0 (auth); until then they 404.
 */
export const appRoutes = {
  signup: "/registro",
  login: "/ingresar",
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
