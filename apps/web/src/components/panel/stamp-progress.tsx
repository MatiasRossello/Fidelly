/**
 * A thin stamp bar. A native <progress> because its fill needs no inline style, which the
 * strict CSP blocks in server HTML (CLAUDE.md §6.6). Decorative: the "4/10" text sits next to it.
 */
export function StampProgress({
  stamps,
  required,
  className = "",
}: {
  readonly stamps: number;
  readonly required: number;
  readonly className?: string;
}) {
  return (
    <progress
      aria-hidden="true"
      value={Math.min(stamps, required)}
      max={required}
      className={`h-1.5 appearance-none overflow-hidden rounded-full bg-primary-soft [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-primary-soft [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary ${className}`}
    />
  );
}
