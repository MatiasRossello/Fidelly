/** The tabs of a program's page, kept in the URL (?vista=) so a link or a reload lands on it. */
export const programViews = ["tarjeta", "compartir", "opciones"] as const;
export type ProgramView = (typeof programViews)[number];

export function programViewOf(value: string | null): ProgramView {
  return programViews.find((view) => view === value) ?? "tarjeta";
}

/** Moves to a tab without a reload; Next.js keeps useSearchParams in step with it. */
export function showProgramView(view: ProgramView) {
  const url = new URL(window.location.href);
  url.searchParams.delete("creado");
  url.searchParams.set("vista", view);
  window.history.replaceState(null, "", url);
}
