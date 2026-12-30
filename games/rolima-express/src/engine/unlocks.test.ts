import { describe, expect, it } from 'vitest';
import { friendIds, roleOf, SECRET_RIDER } from './characters';
import { LEVEL_IDS, TUTORIAL_LEVEL } from './levels';
import type { FriendId, LevelId } from './types';
import {
  availableFriends,
  boxConfig,
  boxSlots,
  kaflaUnlocked,
  pickPartner,
  playablePair,
  type UnlockSave,
} from './unlocks';

const save = (overrides: Partial<UnlockSave> = {}): UnlockSave => ({
  playerId: 'bia',
  partnerId: 'kavis',
  unlocked: [],
  unlockSeed: 42,
  unlockAll: false,
  rides: {},
  ...overrides,
});

const allGolden = Object.fromEntries(LEVEL_IDS.map((id) => [id, { cleared: true, golden: true }]));

describe('unlocks', () => {
  it('keeps the tutorial out of the 21 rides', () => {
    expect(LEVEL_IDS).toHaveLength(21);
    expect(LEVEL_IDS).not.toContain(TUTORIAL_LEVEL.id);
  });

  it('picks a partner with a different role, the same for the same seed', () => {
    for (const roster of [friendIds('classic'), friendIds('extended')])
      for (const player of roster)
        for (const seed of [1, 7, 99]) {
          const partner = pickPartner(player, roster, seed);
          expect(partner).not.toBeNull();
          expect(roster).toContain(partner);
          expect(roleOf(partner as FriendId)).not.toBe(roleOf(player));
          expect(pickPartner(player, roster, seed)).toBe(partner);
        }
  });

  it.each([
    ['classic', 9],
    ['extended', 12],
  ] as const)('spreads the %s roster (%i) evenly over the rides', (mode, size) => {
    const roster = friendIds(mode);
    expect(roster).toHaveLength(size);
    const slots = boxSlots(roster, 1234, 'bia', 'kavis');
    const entries = Object.entries(slots) as [LevelId, FriendId][];
    expect(entries).toHaveLength(size - 2);
    expect(new Set(entries.map(([, id]) => id)).size).toBe(size - 2);
    for (const [, id] of entries) expect(['bia', 'kavis']).not.toContain(id);
    const indexes = entries.map(([level]) => LEVEL_IDS.indexOf(level)).sort((a, b) => a - b);
    const gaps = indexes.slice(1).map((index, k) => index - indexes[k]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    expect(indexes[0]).toBeLessThanOrEqual(2);
    expect(21 - indexes[indexes.length - 1]).toBeLessThanOrEqual(3);
    expect(boxSlots(roster, 1234, 'bia', 'kavis')).toEqual(slots);
    const shuffles = new Set(
      [1, 2, 3, 4, 5].map((seed) => JSON.stringify(boxSlots(roster, seed, 'bia', 'kavis'))),
    );
    expect(shuffles.size).toBeGreaterThan(1);
  });

  it('opens the player, partner and unlocked friends (all with Unlock All), never Kafla early', () => {
    const roster = friendIds('extended');
    expect(availableFriends(save(), roster)).toEqual(['bia', 'kavis']);
    expect(availableFriends(save({ unlocked: ['maris'] }), roster)).toEqual(['bia', 'kavis', 'maris']);
    expect(availableFriends(save({ unlockAll: true }), roster)).toEqual(roster);
    const almost = { ...allGolden, boss_bombardment: { cleared: true, golden: false } };
    expect(kaflaUnlocked(almost)).toBe(false);
    expect(availableFriends(save({ unlockAll: true, rides: almost }), roster)).not.toContain(SECRET_RIDER);
    expect(kaflaUnlocked(allGolden)).toBe(true);
    expect(availableFriends(save({ rides: allGolden }), roster)).toEqual(['bia', 'kavis', SECRET_RIDER]);
  });

  it('configures each ride box: the locked friend, else coins, else nothing', () => {
    const roster = friendIds('classic');
    const slots = boxSlots(roster, 42, 'bia', 'kavis');
    const [level, friend] = Object.entries(slots)[0] as [LevelId, FriendId];
    expect(boxConfig(save(), roster, level)).toEqual({ boxFriend: friend });
    expect(boxConfig(save({ unlocked: [friend] }), roster, level)).toEqual({ boxCoins: true });
    const empty = LEVEL_IDS.find((id) => !slots[id]) as LevelId;
    expect(boxConfig(save(), roster, empty)).toEqual({});
  });

  it('falls back to the player and partner when the saved pair is locked', () => {
    const roster = friendIds('extended');
    expect(playablePair(save({ unlocked: ['maris'] }), roster, ['maris', 'bia'])).toEqual(['maris', 'bia']);
    expect(playablePair(save(), roster, ['maris', 'bia'])).toEqual(['bia', 'kavis']);
    expect(playablePair(save(), roster, [SECRET_RIDER, 'bia'])).toEqual(['bia', 'kavis']);
    expect(playablePair(save({ partnerId: null }), roster, ['maris', 'liana'])).toEqual(['bia', null]);
  });
});
