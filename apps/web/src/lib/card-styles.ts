/**
 * Ready-made colour sets for a program's card. They are card data (stored on the program as
 * hex, like the custom colours), not panel styling. Each set passes WCAG AA: the text and the
 * labels against the background.
 */
export const cardStyles = [
  { id: "violet", background: "#603BC2", foreground: "#FFFFFF", label: "#FFE08A" },
  { id: "plum", background: "#241D32", foreground: "#F5F3FA", label: "#FFE08A" },
  { id: "butter", background: "#FFE08A", foreground: "#241D32", label: "#603BC2" },
  { id: "cream", background: "#FFFDF6", foreground: "#241D32", label: "#603BC2" },
  { id: "forest", background: "#1F4D3A", foreground: "#FFFFFF", label: "#FFE08A" },
  { id: "ocean", background: "#1D4E89", foreground: "#FFFFFF", label: "#FFE08A" },
] as const;

export type CardStyle = (typeof cardStyles)[number];

interface Colors {
  readonly backgroundColor: string;
  readonly foregroundColor: string;
  readonly labelColor: string;
}

/** The ready-made set the colours match, if any (case does not matter). */
export function cardStyleOf(colors: Colors): CardStyle | undefined {
  const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
  return cardStyles.find(
    (style) =>
      same(style.background, colors.backgroundColor) &&
      same(style.foreground, colors.foregroundColor) &&
      same(style.label, colors.labelColor),
  );
}
