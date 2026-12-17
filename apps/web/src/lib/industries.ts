/**
 * Business types with their own landing page (`/para/<slug>`), for searches such as
 * "tarjeta de sellos para cafetería". The slugs stay in Spanish in both languages: that is what
 * people search for in Argentina. Copy lives in next-intl under `Industries.<slug>`.
 */
export const industries = [
  "cafeterias",
  "peluquerias-y-barberias",
  "restaurantes-y-heladerias",
  "tiendas-y-lavaderos",
] as const;

export type Industry = (typeof industries)[number];

export function isIndustry(value: string): value is Industry {
  return (industries as readonly string[]).includes(value);
}

export function industryPath(industry: Industry): `/para/${Industry}` {
  return `/para/${industry}`;
}
