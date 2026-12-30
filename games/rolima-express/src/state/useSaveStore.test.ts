import { describe, expect, it } from 'vitest';
import { LEVEL_IDS } from '../engine/levels';
import type { RideResult } from '../engine/types';
import {
  applyRideResult,
  goldenCarUnlocked,
  initialSave,
  isRideUnlocked,
  mergeSave,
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
    const save = { rides: { timber_drop: applyRideResult(undefined, result()) }, unlockAll: false };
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
    expect(save.recordRide(result())).toEqual({ firstClear: true, newStamps: 2, newBestTime: true });
    expect(useSaveStore.getState().recordRide(result({ timeSec: 45 }))).toEqual({
      firstClear: false,
      newStamps: 0,
      newBestTime: false,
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
    useSaveStore.getState().resetProgress();
    expect(useSaveStore.getState()).toMatchObject({
      rides: {},
      endless: { bestDistanceM: 0, bestCoins: 0 },
      unlockAll: false,
      selectedPair: ['drica', 'mariana'],
      equalStats: true,
      playerId: 'drica',
      musicVolume: 30,
      muted: true,
    });
  });
});
