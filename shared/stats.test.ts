import { describe, expect, it } from 'vitest';
import { addStat, mergeStatBooks, recordStat, type StatBook, sanitizeStatBook } from './stats';
import { formatStat, statTotals } from './ui/Stats';

type Key = 'wins' | 'bestCombo' | 'bestLapMs';

describe('stat books', () => {
  it('sums counts and keeps records when merging, without touching the inputs', () => {
    const life: StatBook<'a' | 'b', Key> = { a: { wins: 2, bestCombo: 5, bestLapMs: 40_000 } };
    const run: StatBook<'a' | 'b', Key> = {};
    addStat(run, 'a', 'wins');
    recordStat(run, 'a', 'bestCombo', 3);
    recordStat(run, 'a', 'bestLapMs', 38_000, 'min');
    recordStat(run, 'b', 'bestLapMs', 41_000, 'min');
    const merged = mergeStatBooks(life, run, { bestCombo: 'max', bestLapMs: 'min' });
    expect(merged).toEqual({ a: { wins: 3, bestCombo: 5, bestLapMs: 38_000 }, b: { bestLapMs: 41_000 } });
    expect(life.a).toEqual({ wins: 2, bestCombo: 5, bestLapMs: 40_000 });
  });

  it('treats 0 as "no record yet" for lowest-wins records', () => {
    const run: StatBook<'a', Key> = {};
    recordStat(run, 'a', 'bestLapMs', 0, 'min');
    recordStat(run, 'a', 'bestLapMs', 50_000, 'min');
    recordStat(run, 'a', 'bestLapMs', 0, 'min');
    expect(run.a?.bestLapMs).toBe(50_000);
  });

  it('sanitizes a stored book to known ids and keys with positive numbers', () => {
    const raw = { a: { wins: 3, bestCombo: -1, junk: 9, bestLapMs: 'x' }, zed: { wins: 1 }, b: 5 };
    expect(sanitizeStatBook(raw, ['a', 'b'], ['wins', 'bestCombo', 'bestLapMs'])).toEqual({ a: { wins: 3 } });
  });
});

describe('stats table', () => {
  it('totals counts, keeps the best record and skips empty lowest-wins records', () => {
    const rows = [
      { id: 'a', name: 'A', values: { wins: 2, bestCombo: 4, bestLapMs: 0 } },
      { id: 'b', name: 'B', values: { wins: 1, bestCombo: 7, bestLapMs: 62_345 } },
    ];
    const totals = statTotals(rows, [
      { key: 'wins', label: 'Wins' },
      { key: 'bestCombo', label: 'Best combo', best: 'max' },
      { key: 'bestLapMs', label: 'Best lap', best: 'min', format: 'ms' },
    ]);
    expect(totals).toEqual({ wins: 3, bestCombo: 7, bestLapMs: 62_345 });
  });

  it('formats counts, distances, race times and durations', () => {
    expect(formatStat(12345, {}, 'en')).toBe('12,345');
    expect(formatStat(12345, {}, 'pt')).toBe('12.345');
    expect(formatStat(1530, { format: 'distance' }, 'en')).toBe('1.5 km');
    expect(formatStat(62_345, { format: 'ms', best: 'min' }, 'en')).toBe('1:02.35');
    expect(formatStat(0, { format: 'ms', best: 'min' }, 'en')).toBe('–');
    expect(formatStat(3725, { format: 'seconds' }, 'en')).toBe('1:02:05');
  });
});
