import { describe, expect, it } from 'vitest';
import { LETTERS } from './constants';
import { LEVEL_IDS, LEVELS } from './levels';
import { THEMES } from './themes';
import { buildLevelTrack, COIN_MAX, COIN_MIN, groundYAt, segmentY } from './trackBuilder';

describe('levels', () => {
  it('has 12 rides with unique ids in campaign order', () => {
    expect(LEVELS).toHaveLength(12);
    expect(new Set(LEVEL_IDS).size).toBe(12);
    LEVELS.forEach((level, index) => {
      expect(level.index).toBe(index);
      expect(THEMES[level.theme]).toBeDefined();
      if (level.gimmicks.includes('chase')) expect(level.villain).toBeDefined();
    });
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))(
    '%s keeps the ride-card invariants',
    (_id, level) => {
      const track = buildLevelTrack(level);
      const count = (kind: string) => track.pickups.filter((p) => p.kind === kind).length;
      const coins = count('coin');
      expect(coins).toBeGreaterThanOrEqual(Math.max(140, COIN_MIN));
      expect(coins).toBeLessThanOrEqual(Math.min(175, COIN_MAX));
      const letters = track.pickups.flatMap((p) => (p.kind === 'letter' ? [p.letter] : []));
      expect([...letters].sort()).toEqual([...LETTERS].sort());
      expect(count('golden')).toBe(1);
      expect(count('buddy')).toBe(2);
      expect(new Set(track.pickups.map((p) => p.id)).size).toBe(track.pickups.length);

      expect(track.checkpointX).not.toBeNull();
      expect(track.finishX).not.toBeNull();
      const finishX = track.finishX ?? 0;
      expect(track.checkpointX ?? 0).toBeGreaterThan(track.startX);
      expect(finishX).toBeGreaterThan(track.checkpointX ?? 0);
      expect(groundYAt(track, finishX)).not.toBeNull();
      expect(groundYAt(track, track.checkpointX ?? 0)).not.toBeNull();
      for (const p of track.pickups) expect(p.x).toBeLessThan(finishX);
    },
  );

  it('lays continuous ground: every non-gap join meets the previous segment', () => {
    for (const level of LEVELS) {
      const { segments } = buildLevelTrack(level);
      for (let k = 1; k < segments.length; k++) {
        const prev = segments[k - 1];
        const seg = segments[k];
        expect(seg.x0).toBeCloseTo(prev.x1, 6);
        if (prev.kind !== 'gap' && seg.kind !== 'gap') {
          expect(segmentY(seg, seg.x0)).toBeCloseTo(segmentY(prev, prev.x1), 3);
        }
      }
    }
  });
});
