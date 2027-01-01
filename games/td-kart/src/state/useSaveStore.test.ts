import { describe, expect, it } from 'vitest';
import { applyBossWin, applyGpRace, awardTrophy, recordTimeTrial } from '../engine/progression';
import {
  migrateSave,
  SAVE_VERSION,
  sanitizeProgress,
  sanitizeSetup,
  sanitizeStats,
  useSaveStore,
} from './useSaveStore';

describe('roster switch', () => {
  it('older saves load as Classic', () => {
    expect(sanitizeProgress({ starterId: 'kavis' }).rosterMode).toBe('classic');
    expect(sanitizeProgress({ starterId: 'liana', rosterMode: 'extended' })).toMatchObject({
      rosterMode: 'extended',
      unlockedRacers: ['liana'],
    });
  });

  it('resetForRoster restarts the run but keeps best times, trophies and settings', () => {
    const store = useSaveStore.getState();
    store.chooseStarter('kavis');
    store.setUnlockAll(true);
    store.setAutoGas(false);
    const progress = useSaveStore.getState().progress;
    applyGpRace(progress, 'rural_lands', 'kavis', 1);
    awardTrophy(progress, 'cup_3', '100cc', 1);
    recordTimeTrial(progress, 'rural_lands', '100cc', 20000, 61000);
    applyBossWin(progress);

    useSaveStore.getState().resetForRoster('extended');
    const after = useSaveStore.getState();
    expect(after.progress).toMatchObject({
      rosterMode: 'extended',
      starterId: null,
      unlockedRacers: [],
      clearedTracks: [],
      bossDefeated: false,
      unlockAllPartyMode: false,
      cupTrophies: { cup_3_100cc: 'gold' },
      bestTimesMs: { rural_lands_100cc: { lap: 20000, total: 61000 } },
    });
    expect(after.setup.racer).toBeNull();
    expect(after.autoGas).toBe(false);

    after.chooseStarter('mateus');
    expect(useSaveStore.getState().progress).toMatchObject({ rosterMode: 'extended', starterId: 'mateus' });
  });
});

describe('track renames', () => {
  it('migrates bias_pitch saves to soccer_pitch', () => {
    const progress = sanitizeProgress({
      starterId: 'kavis',
      clearedTracks: ['bias_pitch'],
      bestTimesMs: { bias_pitch_100cc: { lap: 20000, total: 61000 } },
    });
    expect(progress.clearedTracks).toEqual(['soccer_pitch']);
    expect(progress.bestTimesMs).toEqual({ soccer_pitch_100cc: { lap: 20000, total: 61000 } });
    expect(sanitizeSetup({ trackId: 'bias_pitch' }).trackId).toBe('soccer_pitch');
  });

  it('migrates sertao_dustway saves to rural_lands', () => {
    const progress = sanitizeProgress({
      starterId: 'bia',
      clearedTracks: ['sertao_dustway'],
      bestTimesMs: { sertao_dustway_150cc: { lap: 25000, total: 76000 } },
    });
    expect(progress.clearedTracks).toEqual(['rural_lands']);
    expect(progress.bestTimesMs).toEqual({ rural_lands_150cc: { lap: 25000, total: 76000 } });
    expect(sanitizeSetup({ trackId: 'sertao_dustway' }).trackId).toBe('rural_lands');
  });
});

describe('stats', () => {
  it('migrates a v1 save: everything carries over and stats start empty', () => {
    const v1 = { progress: { starterId: 'kavis' }, muted: true, musicVolume: 40 };
    expect(migrateSave(v1, 1)).toEqual({ ...v1, stats: {} });
    expect(migrateSave({ stats: { kavis: { wins: 2 } } }, SAVE_VERSION)).toEqual({
      stats: { kavis: { wins: 2 } },
    });
  });

  it('sanitizes stored stats', () => {
    expect(sanitizeStats({ kavis: { wins: 2, laps: -1, nope: 3 }, ghost: { wins: 1 } })).toEqual({
      kavis: { wins: 2 },
    });
  });

  it('recordStats sums counts and keeps the best lap and place; only a full reset clears them', () => {
    const store = useSaveStore.getState();
    store.chooseStarter('kavis');
    store.resetSave();
    store.recordStats({ kavis: { races: 1, bestLapMs: 30000, bestRank: 3 } });
    store.recordStats({ kavis: { races: 1, bestLapMs: 32000, bestRank: 1 }, bia: { coins: 4 } });
    expect(useSaveStore.getState().stats).toEqual({
      kavis: { races: 2, bestLapMs: 30000, bestRank: 1 },
      bia: { coins: 4 },
    });
    useSaveStore.getState().resetForRoster('extended');
    expect(useSaveStore.getState().stats.bia).toEqual({ coins: 4 });
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().stats).toEqual({});
  });
});
