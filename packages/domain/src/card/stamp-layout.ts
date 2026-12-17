/** Most stamps drawn side by side on a card: more would shrink them too much on a phone. */
export const MAX_STAMPS_PER_ROW = 5;

/**
 * How many stamps go in each row of a card: at most {@link MAX_STAMPS_PER_ROW}, as even as
 * possible, the longer rows first (7 → 4 + 3, 10 → 5 + 5, 30 → six rows of 5).
 */
export function stampRows(total: number): readonly number[] {
  if (total <= 0) return [];
  const rows = Math.ceil(total / MAX_STAMPS_PER_ROW);
  const base = Math.floor(total / rows);
  const longer = total % rows;
  return Array.from({ length: rows }, (_, index) => base + (index < longer ? 1 : 0));
}
