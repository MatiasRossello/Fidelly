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

/** Grid columns that split a card's stamps into even rows. */
export const stampColumns: Record<number, { readonly pass: string; readonly example: string }> = {
  6: { pass: "grid-cols-6", example: "grid-cols-6" },
  8: { pass: "grid-cols-4", example: "mx-auto max-w-sm grid-cols-4" },
  10: { pass: "grid-cols-5", example: "grid-cols-5" },
};

/** The sample program each page shows: stamps for the reward and the partial reward's stamp. */
export const industryPrograms: Record<
  Industry,
  { readonly stamps: number; readonly partialAt: number }
> = {
  cafeterias: { stamps: 10, partialAt: 5 },
  "peluquerias-y-barberias": { stamps: 6, partialAt: 3 },
  "restaurantes-y-heladerias": { stamps: 8, partialAt: 4 },
  "tiendas-y-lavaderos": { stamps: 10, partialAt: 5 },
};

export function isIndustry(value: string): value is Industry {
  return (industries as readonly string[]).includes(value);
}

export function industryPath(industry: Industry): `/para/${Industry}` {
  return `/para/${industry}`;
}
