import { describe, expect, it } from 'vitest';
import { friendIds, roleOf } from '../engine/characters';
import { LEVEL_IDS } from '../engine/levels';
import { emptyStats } from '../engine/stats';
import type { RideResult } from '../engine/types';
import { boxSlots } from '../engine/unlocks';
import {
  applyRideResult,
  goldenCarUnlocked,
  initialSave,
  isRideUnlocked,
  mergeSave,
  migrateSave,
  stampCount,
  TOTAL_STAMPS,
  useSaveStore,
} from './useSaveStore';

function result(overrides: Partial<RideResult> = {}): RideResult {
  return {
    kind: 'ride',
    levelId: 'timber_drop',
    cleared: true,
    timeSec: 40,
    coins: 120,
    letters: ['T', 'A', 'R'],
    golden: false,
    rank: null,
    firstPlace: false,
    stamps: { clear: true, coins: true, tarde: false, golden: false },
    deaths: 0,
    foundFriend: null,
    ...overrides,
  };
}

describe('ride cards', () => {
  it('accumulates stamps and keeps the bests', () => {
    let card = applyRideResult(undefined, result());
    card = applyRideResult(
      card,
      result({
        timeSec: 50,
        coins: 90,
        golden: true,
        stamps: { clear: true, coins: false, tarde: true, golden: true },
      }),
    );
    expect(card).toMatchObject({
      cleared: true,
      coins: true,
      tarde: true,
      golden: true,
      bestCoins: 120,
      bestTimeSec: 40,
    });
  });

  it('a 4th place derby finish keeps mastery stamps but not the clear', () => {
    const card = applyRideResult(
      undefined,
      result({
        levelId: 'jungle_derby',
        cleared: false,
        rank: 4,
        stamps: { clear: false, coins: true, tarde: false, golden: false },
      }),
    );
    expect(card).toMatchObject({ cleared: false, coins: true, bestRank: 4, bestTimeSec: null });
    expect(
      applyRideResult(card, result({ levelId: 'jungle_derby', rank: 1, firstPlace: true })),
    ).toMatchObject({
      cleared: true,
      firstPlace: true,
      bestRank: 1,
    });
  });

  it('opens rides in order and unlocks the Golden Car at 56 of 84 stamps', () => {
    const save = {
      rides: { timber_drop: applyRideResult(undefined, result()) },
      unlockAll: false,
      tutorialDone: true,
    };
    expect(isRideUnlocked({ ...save, tutorialDone: false }, 'timber_drop')).toBe(false);
    expect(isRideUnlocked({ rides: {}, unlockAll: false, tutorialDone: false }, 'tutorial')).toBe(true);
    expect(isRideUnlocked(save, 'timber_drop')).toBe(true);
    expect(isRideUnlocked(save, 'twin_rails')).toBe(true);
    expect(isRideUnlocked(save, 'gate_crasher')).toBe(false);
    expect(isRideUnlocked({ ...save, unlockAll: true }, 'boss_bombardment')).toBe(true);
    const full = {
      cleared: true,
      firstPlace: false,
      coins: true,
      tarde: true,
      golden: true,
      bestCoins: 0,
      bestTimeSec: 1,
      bestRank: null,
    };
    const fourteen = Object.fromEntries(LEVEL_IDS.slice(0, 14).map((id) => [id, full]));
    expect(TOTAL_STAMPS).toBe(84);
    expect(stampCount(fourteen)).toBe(56);
    expect(goldenCarUnlocked(fourteen)).toBe(true);
    expect(goldenCarUnlocked({ ...fourteen, timber_drop: { ...full, golden: false } })).toBe(false);
  });
});

describe('mergeSave', () => {
  it('fills safe defaults for missing or broken saves', () => {
    expect(mergeSave(null, initialSave)).toEqual(initialSave);
    const merged = mergeSave(
      {
        rides: { timber_drop: { cleared: true, bestCoins: -3, bestRank: 9 }, bogus: { cleared: true } },
        endless: { bestDistanceM: 'far' },
        selectedPair: ['bia', 'bia'],
        playerId: 'nobody',
        musicVolume: 140,
        rosterMode: 'weird',
      },
      initialSave,
    );
    expect(merged.rides).toEqual({
      timber_drop: {
        cleared: true,
        firstPlace: false,
        coins: false,
        tarde: false,
        golden: false,
        bestCoins: 0,
        bestTimeSec: null,
        bestRank: 6,
      },
    });
    expect(merged.endless).toEqual({ bestDistanceM: 0, bestCoins: 0 });
    expect(merged.selectedPair).toEqual(initialSave.selectedPair);
    expect(merged.playerId).toBeNull();
    expect(merged.musicVolume).toBe(100);
    expect(merged.rosterMode).toBe('classic');
  });

  it('keeps records only for rides that survived the 21-ride expansion', () => {
    const record = {
      cleared: true,
      coins: true,
      tarde: true,
      golden: false,
      bestCoins: 150,
      bestTimeSec: 50,
    };
    const merged = mergeSave(
      {
        rides: {
          timber_drop: record,
          gate_crasher: record,
          ghost_train: record,
          sky_hangar: record,
          flaviane_express: record,
          trestle_derby: record,
          neon_tunnel: record,
          alpine_rush: record,
          canyon_split: record,
          volcano_plunge: record,
          phantom_grand_prix: record,
          starlight_colossus: record,
        },
      },
      initialSave,
    );
    expect(Object.keys(merged.rides).sort()).toEqual(
      ['flaviane_express', 'gate_crasher', 'ghost_train', 'sky_hangar', 'timber_drop'].sort(),
    );
    expect(merged.rides.ghost_train).toMatchObject({ cleared: true, bestCoins: 150, bestTimeSec: 50 });
  });
});

describe('useSaveStore', () => {
  it('records rides and Endless runs, and a reset keeps preferences', () => {
    const save = useSaveStore.getState();
    expect(save.recordRide(result())).toEqual({
      firstClear: true,
      newStamps: 2,
      newBestTime: true,
      newFriend: null,
    });
    expect(useSaveStore.getState().recordRide(result({ timeSec: 45 }))).toEqual({
      firstClear: false,
      newStamps: 0,
      newBestTime: false,
      newFriend: null,
    });
    expect(save.recordEndless({ kind: 'endless', distanceM: 320, coins: 40, timeSec: 30 })).toBe(true);
    expect(
      useSaveStore.getState().recordEndless({ kind: 'endless', distanceM: 100, coins: 60, timeSec: 9 }),
    ).toBe(false);
    expect(useSaveStore.getState().endless).toEqual({ bestDistanceM: 320, bestCoins: 60 });
    save.setSelectedPair(['drica', 'mariana']);
    save.setEqualStats(true);
    save.setPlayer('drica');
    save.setVolume('musicVolume', 30);
    save.toggleMute();
    save.setUnlockAll(true);
    save.setGoldenCar(false);
    save.setShowMeters(true);
    save.recordStats({ bia: { ...emptyStats(), coins: 3, bestChain: 2 } });
    useSaveStore.getState().recordStats({ bia: { ...emptyStats(), coins: 2, bestChain: 5 } });
    expect(useSaveStore.getState().stats.bia).toMatchObject({ coins: 5, bestChain: 5 });
    useSaveStore.getState().resetProgress();
    expect(useSaveStore.getState()).toMatchObject({
      rides: {},
      endless: { bestDistanceM: 0, bestCoins: 0 },
      stats: {},
      unlockAll: false,
      selectedPair: initialSave.selectedPair,
      playerId: null,
      equalStats: true,
      showMeters: true,
      goldenCar: false,
      musicVolume: 30,
      muted: true,
    });
  });
});

describe('unlock progression', () => {
  const reset = () => useSaveStore.setState({ ...initialSave, playerId: 'bia', unlockSeed: 77 });

  it('the tutorial brings a different-role partner without a ride card or stamps', () => {
    reset();
    const update = useSaveStore.getState().recordRide(result({ levelId: 'tutorial' }));
    const state = useSaveStore.getState();
    expect(state.tutorialDone).toBe(true);
    expect(state.partnerId).not.toBeNull();
    expect(roleOf(state.partnerId ?? 'bia')).not.toBe(roleOf('bia'));
    expect(update).toEqual({
      firstClear: true,
      newStamps: 0,
      newBestTime: false,
      newFriend: state.partnerId,
    });
    expect(state.selectedPair).toEqual(['bia', state.partnerId]);
    expect(state.rides).toEqual({});
    expect(TOTAL_STAMPS).toBe(84);
  });

  it('a box friend joins only when the ride is cleared', () => {
    reset();
    const store = useSaveStore.getState();
    expect(store.recordRide(result({ cleared: false, foundFriend: 'maris' })).newFriend).toBeNull();
    expect(useSaveStore.getState().unlocked).toEqual([]);
    expect(useSaveStore.getState().recordRide(result({ foundFriend: 'maris' })).newFriend).toBe('maris');
    expect(useSaveStore.getState().recordRide(result({ foundFriend: 'maris' })).newFriend).toBeNull();
    expect(useSaveStore.getState().unlocked).toEqual(['maris']);
  });

  it('a roster switch keeps unlocks; a progress reset clears them but keeps the profile', () => {
    reset();
    useSaveStore.setState({ tutorialDone: true, partnerId: 'kavis', unlocked: ['maris', 'liana'] });
    useSaveStore.getState().resetForRoster('classic');
    expect(useSaveStore.getState()).toMatchObject({ unlocked: ['maris', 'liana'], partnerId: 'kavis' });
    const seed = useSaveStore.getState().unlockSeed;
    useSaveStore.setState({ rosterMode: 'extended' });
    useSaveStore.getState().resetProgress();
    expect(useSaveStore.getState()).toMatchObject({
      playerId: null,
      tutorialDone: false,
      partnerId: null,
      unlocked: [],
      rosterMode: 'extended',
    });
    expect(useSaveStore.getState().unlockSeed).not.toBe(seed);
  });

  it('migrates a version-1 save', () => {
    const v1 = {
      playerId: 'bia',
      selectedPair: ['bia', 'kavis'],
      rosterMode: 'extended',
      rides: { timber_drop: applyRideResult(undefined, result()) },
    };
    const migrated = migrateSave(v1, 1, 5) as Record<string, unknown>;
    const slotFriend = boxSlots(friendIds('extended'), 5, 'bia', 'kavis').timber_drop;
    expect(migrated).toMatchObject({ tutorialDone: true, partnerId: 'kavis', unlockSeed: 5 });
    expect(migrated.unlocked).toEqual(slotFriend ? [slotFriend] : []);

    const sameRole = migrateSave({ ...v1, selectedPair: ['bia', 'alessia'] }, 1, 5) as { partnerId: string };
    expect(sameRole.partnerId).not.toBe('alessia');
    expect(roleOf(sameRole.partnerId as 'bia')).not.toBe('acrobat');

    const fresh = migrateSave({ playerId: 'bia', selectedPair: ['bia', 'kavis'] }, 1, 5);
    expect(fresh).toMatchObject({ tutorialDone: false, partnerId: null, unlocked: [] });
    const merged = mergeSave(migrated, initialSave);
    expect(merged).toMatchObject({ tutorialDone: true, partnerId: 'kavis', unlockSeed: 5 });
    expect(migrated.stats).toEqual({});
    expect(migrateSave(migrated, 3)).toBe(migrated);
  });

  it('starts a version-2 save at zero stats and sanitizes saved ones', () => {
    const v2 = { playerId: 'bia', tutorialDone: true, unlocked: ['kavis'], unlockSeed: 7 };
    expect(migrateSave(v2, 2)).toEqual({ ...v2, stats: {} });
    const merged = mergeSave(
      { stats: { bia: { coins: 4, jumps: -2, driverM: 1.5, bogus: 9 }, nobody: { coins: 1 } } },
      initialSave,
    );
    expect(merged.stats).toEqual({ bia: { ...emptyStats(), coins: 4, driverM: 1.5 } });
  });
});
