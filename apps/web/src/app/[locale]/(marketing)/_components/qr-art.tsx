import { cn } from "@fidelly/ui/lib/utils";

const SIZE = 25;
const FINDER = 7;

/** Deterministic pseudo-random generator so server and client render the same QR. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function isInFinder(x: number, y: number) {
  const near = (v: number, start: number) => v >= start && v < start + FINDER + 1;
  return (
    (near(x, 0) && near(y, 0)) ||
    (near(x, SIZE - FINDER - 1) && near(y, 0)) ||
    (near(x, 0) && near(y, SIZE - FINDER - 1))
  );
}

function buildModules(seed: number) {
  const random = seededRandom(seed);
  const modules: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!isInFinder(x, y) && random() > 0.52) {
        modules.push({ x, y });
      }
    }
  }
  return modules;
}

const FINDER_ORIGINS = [
  [0, 0],
  [SIZE - FINDER, 0],
  [0, SIZE - FINDER],
] as const;

/** Decorative QR-like art. Real passes carry the card's opaque public token. */
export function QrArt({ seed = 7, className }: { seed?: number; className?: string }) {
  const modules = buildModules(seed);
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={cn("text-device", className)}
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {FINDER_ORIGINS.map(([fx, fy]) => (
        <g key={`${fx}-${fy}`} fill="currentColor">
          <path d={`M${fx} ${fy}h7v7h-7z M${fx + 1} ${fy + 1}v5h5v-5z`} fillRule="evenodd" />
          <rect x={fx + 2} y={fy + 2} width={3} height={3} />
        </g>
      ))}
      {modules.map(({ x, y }) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}
