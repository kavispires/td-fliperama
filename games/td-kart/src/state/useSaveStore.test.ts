import { describe, expect, it } from 'vitest';
import { applyBossWin, applyGpRace, awardTrophy, recordTimeTrial } from '../engine/progression';
import { sanitizeProgress, sanitizeSetup, useSaveStore } from './useSaveStore';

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
