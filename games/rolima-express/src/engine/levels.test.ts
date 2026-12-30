import { describe, expect, it } from 'vitest';
import { LETTERS } from './constants';
import { LEVEL_IDS, LEVELS } from './levels';
import { THEME_IDS, THEMES } from './themes';
import { buildLevelTrack, COIN_MAX, COIN_MIN, EXCLUSIVE_CHUNKS, groundYAt, segmentY } from './trackBuilder';
import type { GimmickId } from './types';

const GIMMICKS: GimmickId[] = [
  'classic',
  'twin_rails',
  'gates',
  'bouncy',
  'cannons',
  'race',
  'dark',
  'pendulums',
  'chase',
  'crumble',
  'tnt',
  'traffic',
  'updrafts',
  'snowball',
  'switch_race',
  'ceiling',
  'flames',
  'pistons',
  'glass',
  'beat_flip',
  'air_raid',
];

describe('levels', () => {
  it('has 21 rides, one headline gimmick each, 3 per park in park order', () => {
    expect(LEVELS).toHaveLength(21);
    expect(new Set(LEVEL_IDS).size).toBe(21);
    expect(LEVELS.map((level) => level.gimmick)).toEqual(GIMMICKS);
    LEVELS.forEach((level, index) => {
      expect(level.index).toBe(index);
      expect(THEMES[level.theme]).toBeDefined();
      expect(level.theme).toBe(THEME_IDS[Math.floor(index / 3)]);
      expect(level.powerUps?.length ?? 0).toBeGreaterThan(0);
      if (level.gimmick === 'chase' || level.gimmick === 'air_raid') expect(level.villain).toBeDefined();
    });
  });

  it('uses park-exclusive chunks only in their own park', () => {
    for (const level of LEVELS) {
      for (const chunk of level.chunks) {
        const owner = EXCLUSIVE_CHUNKS[chunk.kind];
        if (!owner) continue;
        const park = THEME_IDS.find((id) => THEMES[id].exclusive === owner);
        expect(park ?? level.theme).toBe(level.theme);
      }
    }
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))(
    '%s keeps the ride-card invariants',
    (_id, level) => {
      const track = buildLevelTrack(level);
      const count = (kind: string) => track.pickups.filter((p) => p.kind === kind).length;
      const coins = count('coin');
      expect(coins).toBeGreaterThanOrEqual(COIN_MIN);
      expect(coins).toBeLessThanOrEqual(COIN_MAX);
      const letters = track.pickups.flatMap((p) => (p.kind === 'letter' ? [p.letter] : []));
      expect([...letters].sort()).toEqual([...LETTERS].sort());
      expect(count('golden')).toBe(1);
      expect(count('buddy')).toBe(2);
      expect(count('power')).toBe((level.powerUps?.length ?? 0) + (level.powersAt?.length ?? 0));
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
