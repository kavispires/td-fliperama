// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { initialSave, SAVE_VERSION, STORAGE_KEY, useSaveStore } from './useSaveStore';

describe('resetForRoster', () => {
  beforeEach(() => useSaveStore.setState(initialSave));

  it('starts the new roster fresh, boss win and clears included', () => {
    const store = useSaveStore.getState();
    store.unlock('mariana');
    store.defeatBoss();
    useSaveStore.getState().resetForRoster('extended');
    const save = useSaveStore.getState();
    expect(save).toMatchObject({
      rosterMode: 'extended',
      playerId: null,
      unlockedIds: [],
      bossDefeated: false,
      arcadeClears: 0,
    });
  });
});

describe('stats', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    useSaveStore.setState(initialSave);
  });

  it('adds counts and keeps the best combo record', () => {
    const { recordStats } = useSaveStore.getState();
    recordStats({ kavis: { hits: 10, bestCombo: 5 } });
    recordStats({ kavis: { hits: 3, bestCombo: 3 }, mariana: { wins: 1 } });
    expect(useSaveStore.getState().stats).toEqual({
      kavis: { hits: 13, bestCombo: 5 },
      mariana: { wins: 1 },
    });
  });

  it('survives a roster change but not a progress reset', () => {
    useSaveStore.getState().recordStats({ kavis: { matches: 2 } });
    useSaveStore.getState().resetForRoster('extended');
    expect(useSaveStore.getState().stats).toEqual({ kavis: { matches: 2 } });
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().stats).toEqual({});
  });

  it('migrates a version 1 save: everything kept, stats start at zero', async () => {
    const v1 = {
      rosterMode: 'classic',
      playerId: 'kavis',
      unlockedIds: ['kavis', 'mariana'],
      bossDefeated: true,
      arcadeClears: 3,
      unlockAllPartyMode: false,
      muted: true,
      musicVolume: 40,
      effectsVolume: 70,
      exaggeratedBlood: true,
      easySpecials: true,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v1, version: 1 }));
    await useSaveStore.persist.rehydrate();
    const save = useSaveStore.getState();
    expect(save).toMatchObject({ ...v1, stats: {} });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').version).toBe(SAVE_VERSION);
  });

  it('sanitizes stored stats on load', async () => {
    const stats = { kavis: { hits: 4, wins: -1, jumps: 'x' }, nobody: { hits: 9 }, mariana: 7 };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { stats }, version: SAVE_VERSION }));
    await useSaveStore.persist.rehydrate();
    expect(useSaveStore.getState().stats).toEqual({ kavis: { hits: 4 } });
  });
});
