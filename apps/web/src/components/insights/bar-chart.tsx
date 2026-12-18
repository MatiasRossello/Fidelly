interface Bar {
  /** Accessible name of the bar: date and value, already translated. */
  readonly label: string;
  readonly value: number;
}

/**
 * One series over time as thin bars in the brand's primary color (a single hue, so no legend).
 * Each column answers hover with its date and value (its `title`); the page pairs the chart
 * with a table of the same data.
 *
 * Heights are SVG attributes, never inline styles (the CSP forbids them), and the SVG holds no
 * <title> elements: React streams those apart inside a `style="display:none"` wrapper.
 */
export function BarChart({
  bars,
  label,
  startLabel,
  endLabel,
  heightClass = "h-32",
  fill = false,
}: {
  readonly bars: readonly Bar[];
  readonly label: string;
  readonly startLabel: string;
  readonly endLabel: string;
  /** Tailwind height of the plot area. */
  readonly heightClass?: string;
  /** Grow to the height the parent gives (the Resumen's full-screen chart). */
  readonly fill?: boolean;
}) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <figure className={fill ? "flex min-h-0 flex-1 flex-col gap-1" : "grid gap-1"}>
      <div
        role="img"
        aria-label={label}
        className={`flex ${fill ? "min-h-48 flex-1" : heightClass} items-end gap-0.5 border-b border-border`}
      >
        {bars.map((bar) => {
          const height = (bar.value / max) * 100;
          return (
            // The hit target is the whole column, taller than the bar.
            <div key={bar.label} title={bar.label} className="group flex h-full min-w-0 flex-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 10 100"
                preserveAspectRatio="none"
                className="h-full w-full"
              >
                {bar.value > 0 ? (
                  <rect
                    x="0"
                    y={100 - height}
                    width="10"
                    height={height}
                    className="fill-primary group-hover:opacity-80"
                  />
                ) : null}
              </svg>
            </div>
          );
        })}
      </div>
      <figcaption className="flex justify-between text-xs text-muted-foreground">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </figcaption>
    </figure>
  );
}
