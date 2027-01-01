/**
 * Lifetime per-character stats, shared by every game: a run tallies numbers into a `StatBook` (character id →
 * stat key → number) and the save folds it into the lifetime book with `mergeStatBooks`.
 *
 * Most stats are counts that sum. A stat listed in `bests` keeps a record instead: `'max'` keeps the highest
 * value, `'min'` the lowest positive one (0 means "none yet", e.g. no lap driven).
 */
export type StatValues<K extends string> = Partial<Record<K, number>>;
export type StatBook<Id extends string, K extends string> = Partial<Record<Id, StatValues<K>>>;
export type StatBests<K extends string> = Partial<Record<K, 'max' | 'min'>>;

/** Adds `amount` to one character's stat. */
export function addStat<Id extends string, K extends string>(
  book: StatBook<Id, K>,
  id: Id,
  key: K,
  amount = 1,
): void {
  const values: StatValues<K> = book[id] ?? {};
  book[id] = values;
  values[key] = (values[key] ?? 0) + amount;
}

/** Keeps `value` as one character's record when it beats the current one (`'min'` ignores values ≤ 0). */
export function recordStat<Id extends string, K extends string>(
  book: StatBook<Id, K>,
  id: Id,
  key: K,
  value: number,
  best: 'max' | 'min' = 'max',
): void {
  const values: StatValues<K> = book[id] ?? {};
  book[id] = values;
  values[key] = bestOf(values[key] ?? 0, value, best);
}

function bestOf(a: number, b: number, best: 'max' | 'min'): number {
  if (best === 'max') return Math.max(a, b);
  if (a <= 0) return Math.max(0, b);
  if (b <= 0) return a;
  return Math.min(a, b);
}

/** Folds one value into another: counts sum, records keep the best. */
export function mergeStatValue(a: number, b: number, best: 'max' | 'min' | undefined): number {
  return best ? bestOf(a, b, best) : a + b;
}

/** Folds `b` into a copy of `a`: counts sum, records keep the best. Neither input is changed. */
export function mergeStatBooks<Id extends string, K extends string>(
  a: StatBook<Id, K>,
  b: StatBook<Id, K>,
  bests: StatBests<K> = {},
): StatBook<Id, K> {
  const out: StatBook<Id, K> = {};
  for (const [id, values] of Object.entries(a) as [Id, StatValues<K>][]) out[id] = { ...values };
  for (const [id, values] of Object.entries(b) as [Id, StatValues<K>][]) {
    const into: StatValues<K> = out[id] ?? {};
    out[id] = into;
    for (const [key, value] of Object.entries(values) as [K, number][])
      into[key] = mergeStatValue(into[key] ?? 0, value, bests[key]);
  }
  return out;
}

/** Keeps only finite, non-negative numbers for the given ids and keys (for sanitizing a stored save). */
export function sanitizeStatBook<Id extends string, K extends string>(
  raw: unknown,
  ids: readonly Id[],
  keys: readonly K[],
): StatBook<Id, K> {
  const out: StatBook<Id, K> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const id of ids) {
    const values = (raw as Record<string, unknown>)[id];
    if (!values || typeof values !== 'object') continue;
    const clean: StatValues<K> = {};
    for (const key of keys) {
      const value = (values as Record<string, unknown>)[key];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) clean[key] = value;
    }
    if (Object.keys(clean).length) out[id] = clean;
  }
  return out;
}
