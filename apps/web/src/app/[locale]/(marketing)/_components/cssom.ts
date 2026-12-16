/**
 * The strict CSP (CLAUDE.md §6.6) blocks `style` attributes in server-rendered HTML.
 * Styles set through the CSSOM after mount are allowed, so layout values that come from
 * data (positions, sizes) are applied with this ref callback instead of the `style` prop.
 * Motion elements keep using `style`: `csp-motion` defers it until after hydration.
 */
export function cssom(
  styles: Partial<Record<"left" | "top" | "width" | "height" | "marginLeft" | "marginTop", string>>,
) {
  return (element: HTMLElement | SVGElement | null) => {
    if (element) Object.assign(element.style, styles);
  };
}
