import { describe, expect, it } from 'vitest';
import { friendIds, SECRET_RIDER } from '../engine/characters';
import { LEVEL_IDS } from '../engine/levels';
import type { LevelId } from '../engine/types';
import { pairTiles } from './pairRoster';

const roster = friendIds('extended');
const base = {
  playerId: roster[0],
  partnerId: null,
  unlocked: [],
  unlockSeed: 1234,
  unlockAll: false,
  rides: {},
  tutorialDone: false,
};
const allGolden = Object.fromEntries(LEVEL_IDS.map((id) => [id, { cleared: true, golden: true }])) as Record<
  LevelId,
  { cleared: boolean; golden: boolean }
>;

describe('pairTiles', () => {
  it('opens only the player before the tutorial; the rest are silhouettes with a hint', () => {
    const tiles = pairTiles(base, roster);
    expect(tiles.filter((tile) => tile.open).map((tile) => tile.id)).toEqual([roster[0]]);
    expect(tiles).toHaveLength(roster.length);
    const locked = tiles.filter((tile) => !tile.open);
    expect(locked.filter((tile) => tile.afterTutorial)).toHaveLength(1);
    for (const tile of locked) expect(tile.afterTutorial || tile.foundIn !== null).toBe(true);
  });

  it('never lists the secret rider until every golden mug is stamped', () => {
    const almost = { ...allGolden, [LEVEL_IDS[0]]: { cleared: true, golden: false } };
    for (const save of [base, { ...base, tutorialDone: true, unlockAll: true, rides: almost }])
      expect(pairTiles(save, roster).some((tile) => tile.id === SECRET_RIDER)).toBe(false);
    const tiles = pairTiles({ ...base, tutorialDone: true, rides: allGolden }, roster);
    expect(tiles.at(-1)).toEqual({ id: SECRET_RIDER, open: true, foundIn: null, afterTutorial: false });
  });
});
