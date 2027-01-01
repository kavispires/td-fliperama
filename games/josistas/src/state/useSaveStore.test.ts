// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { initialSave, SAVE_VERSION, STORAGE_KEY, useSaveStore } from './useSaveStore';

afterEach(() => {
  localStorage.clear();
  useSaveStore.setState({ ...initialSave });
});

async function load(saved: object, version = 1) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: saved, version }));
  await useSaveStore.persist.rehydrate();
  return useSaveStore.getState();
}

describe('briefed stages', () => {
  it('defaults to none for older saves', async () => {
    expect((await load({ muted: true })).briefedStages).toEqual([]);
  });

  it('keeps only valid, unique League stage ids', async () => {
    const state = await load({ briefedStages: [3, 1, 3, 0, 11, 2.5, 'x', 10] });
    expect(state.briefedStages).toEqual([1, 3, 10]);
  });

  it('records a stage once and clears on reset', () => {
    const store = useSaveStore.getState();
    store.markBriefed(2);
    store.markBriefed(2);
    expect(useSaveStore.getState().briefedStages).toEqual([2]);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().briefedStages).toEqual([]);
  });
});

describe('stats', () => {
  it('migrates a version 1 save with stats at zero and everything else kept', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { muted: true, endlessBestStreak: 12, tutorialDone: true }, version: 1 }),
    );
    await useSaveStore.persist.rehydrate();
    const state = useSaveStore.getState();
    expect(state.stats).toEqual({});
    expect(state).toMatchObject({ muted: true, endlessBestStreak: 12, tutorialDone: true });
  });

  it('sanitizes stored stats', async () => {
    const state = await load(
      {
        stats: { kavis: { perfects: 3, goods: -1, nope: 4 }, ghost: { perfects: 1 } },
      },
      SAVE_VERSION,
    );
    expect(state.stats).toEqual({ kavis: { perfects: 3 } });
  });

  it('merges runs (bests keep the max), keeps them on a roster change and clears them on reset', () => {
    const store = useSaveStore.getState();
    store.recordStats({ kavis: { perfects: 2, bestStreak: 10 } });
    store.recordStats({ kavis: { perfects: 1, bestStreak: 4 } });
    expect(useSaveStore.getState().stats).toEqual({ kavis: { perfects: 3, bestStreak: 10 } });
    useSaveStore.getState().resetForRoster('extended');
    expect(useSaveStore.getState().stats.kavis?.perfects).toBe(3);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().stats).toEqual({});
  });
});
