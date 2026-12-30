/** Share of the plot's height the tallest column takes; the rest is room for its number. */
const TALLEST = 84;

/**
 * One rounded column with an optional number on top, filling the box it is given. Sizes are SVG
 * attributes, never inline styles (the CSP forbids them). The highlighted column is solid and
 * the rest are softer: the eye goes to the one that matters.
 */
export function Column({
  value,
  max,
  highlighted,
  number,
}: {
  readonly value: number;
  readonly max: number;
  readonly highlighted: boolean;
  /** Printed over the column; null leaves it out. */
  readonly number: string | null;
}) {
  // A sliver marks an empty slot, so the row of columns never looks broken.
  const height = value === 0 ? 1.5 : Math.max(4, (value / Math.max(1, max)) * TALLEST);
  const top = `${String(100 - height)}%`;
  return (
    <svg aria-hidden="true" className="h-full w-full overflow-hidden">
      {/* Taller than the box: only the top corners show rounded. */}
      <rect
        x="8%"
        width="84%"
        y={top}
        height="110%"
        rx={value === 0 ? 0 : 5}
        className={`transition-all duration-500 ${
          value === 0 ? "fill-border" : highlighted ? "fill-primary" : "fill-primary/45"
        }`}
      />
      {number === null ? null : (
        <text
          x="50%"
          y={top}
          dy="-7"
          textAnchor="middle"
          className={`text-xs ${highlighted ? "fill-foreground font-extrabold" : "fill-muted-foreground font-medium"}`}
        >
          {number}
        </text>
      )}
    </svg>
  );
}
