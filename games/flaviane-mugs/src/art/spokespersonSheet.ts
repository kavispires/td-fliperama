/** Layout of the optional drop-in sprite sheet for the LIVE spokesperson cam. */
export const SPOKESPERSON_EXPRESSIONS = ['idle', 'combo', 'miss', 'frenzy', 'one_star'] as const;
export type SpokespersonExpression = (typeof SPOKESPERSON_EXPRESSIONS)[number];

/** Each cell is a square frame; the sheet is one row of 5 cells (1000×200). */
export const SPOKESPERSON_CELL = 200;
export const SPOKESPERSON_COLUMNS = SPOKESPERSON_EXPRESSIONS.length;

/** Which expression the cam shows: a fresh reaction wins, then Frenzy, then a one-star panic, else idle. */
export function spokespersonExpression({
  reaction,
  frenzy,
  stars,
}: {
  reaction: SpokespersonExpression | null;
  frenzy: boolean;
  stars: number;
}): SpokespersonExpression {
  if (reaction) return reaction;
  if (frenzy) return 'frenzy';
  if (stars <= 1) return 'one_star';
  return 'idle';
}
