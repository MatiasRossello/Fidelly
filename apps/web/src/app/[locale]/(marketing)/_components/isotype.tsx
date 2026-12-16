/** 192 px WebP made from public/brand/isotipo.png (1024 px): sharp enough at 2x for every size used. */
const ISOTYPE_SRC = "/brand/isotipo-192.webp";

type IsotypeProps = {
  /** Rendered size in CSS pixels (also the intrinsic width and height, to reserve the space). */
  size: number;
  className?: string;
  /** Above the fold: load it right away instead of when it nears the viewport. */
  priority?: boolean;
};

/**
 * The Fidelly isotype, decorative (empty alt: the brand name is always next to it).
 * A plain <img> on purpose: next/image writes `style="color:transparent"` into the server HTML,
 * which the strict CSP blocks (CLAUDE.md §6.6).
 */
export function Isotype({ size, className, priority = false }: IsotypeProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={ISOTYPE_SRC}
      alt=""
      width={size}
      height={size}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      className={className}
    />
  );
}
