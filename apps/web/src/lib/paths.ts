import { defaultLocale, locales, type Locale } from "@fidelly/domain";

/** App routes without the locale prefix (Spanish has none, English lives under /en). */
export const paths = {
  home: "/",
  login: "/login",
  loginMfa: "/login/mfa",
  signUp: "/registro",
  forgotPassword: "/recuperar",
  resetPassword: "/restablecer",
  onboarding: "/bienvenida",
  mfaSetup: "/seguridad",
  panel: "/panel",
  customers: "/panel/clientes",
  analytics: "/panel/analiticas",
  programs: "/panel/programas",
  newProgram: "/panel/programas/nuevo",
  scanner: "/panel/escaner",
  campaigns: "/panel/campanas",
  settings: "/panel/ajustes",
  account: "/panel/ajustes/cuenta",
  businessSettings: "/panel/ajustes/comercio",
  branches: "/panel/ajustes/sucursales",
  newBranch: "/panel/ajustes/sucursales/nueva",
  activity: "/panel/ajustes/actividad",
  tags: "/panel/ajustes/etiquetas",
  installApp: "/panel/ajustes/app",
  admin: "/admin",
  adminBusinesses: "/admin/comercios",
  adminFailures: "/admin/fallos",
  adminActivity: "/admin/actividad",
  /** Where the owner of a suspended business lands (Fase 6). */
  suspended: "/suspendido",
  /** Where the owner of a business that awaits approval lands (ADR 0015). */
  pending: "/pendiente",
  privacy: "/privacidad",
  terms: "/terminos",
  join: "/unirse",
  /** Where an expired reissue QR lands (CLAUDE.md §2.7). */
  passLinkExpired: "/pase/vencido",
} as const;

/** Detail pages: `/panel/ajustes/sucursales/<id>`, `/panel/programas/<id>`. */
export const branchPath = (id: string) => `${paths.branches}/${id}`;
export const programPath = (id: string) => `${paths.programs}/${id}`;
/** Printable sign-up QR of a program. */
export const programPrintPath = (id: string) => `${paths.programs}/${id}/imprimir`;
export const customerPath = (id: string) => `${paths.customers}/${id}`;
export const adminBusinessPath = (id: string) => `${paths.adminBusinesses}/${id}`;
/** Public sign-up page of a program (its QR points here). */
export const joinPath = (joinCode: string) => `${paths.join}/${joinCode}`;

export function withLocale(locale: Locale, path: string): string {
  if (locale === defaultLocale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Splits `/en/panel` into `{ locale: "en", path: "/panel" }`. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  for (const locale of locales) {
    if (locale === defaultLocale) continue;
    if (pathname === `/${locale}`) return { locale, path: "/" };
    if (pathname.startsWith(`/${locale}/`)) {
      return { locale, path: pathname.slice(locale.length + 1) };
    }
  }
  return { locale: defaultLocale, path: pathname };
}

/**
 * Keeps a `next` redirect target only if it is a path on this site: no scheme, no host,
 * no protocol-relative `//` or `/\` tricks (open redirect protection).
 */
export function safeNextPath(raw: string | null | undefined, fallback: string): string {
  if (!raw || raw.length > 512) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  try {
    const url = new URL(raw, "http://fidelly.invalid");
    if (url.origin !== "http://fidelly.invalid") return fallback;
    const path = `${url.pathname}${url.search}`;
    // Dot segments are resolved by the parser: "/.//evil.com" becomes "//evil.com".
    if (path.startsWith("//") || path.startsWith("/\\")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
