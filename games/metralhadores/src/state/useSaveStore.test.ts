import { describe, expect, it } from 'vitest';
import { DEFAULT_HORDE_OPTIONS } from '../engine/hordeOptions';
import { newSave } from '../engine/progress';
import { mergeStored, migrateStored, SAVE_VERSION, useSaveStore } from './useSaveStore';

describe('stored horde options', () => {
  it('fills in defaults and drops bad values', () => {
    expect(mergeStored({})).toMatchObject({ hordeOptions: DEFAULT_HORDE_OPTIONS, hordeScenery: null });
    const merged = mergeStored({ hordeOptions: { hero: 'wimpy', firing: 'hold' }, hordeScenery: 3 });
    expect(merged.hordeOptions).toEqual({ ...DEFAULT_HORDE_OPTIONS, hero: 'wimpy', firing: 'hold' });
    expect(merged.hordeScenery).toBe(3);
    expect(mergeStored({ hordeScenery: 99 }).hordeScenery).toBeNull();
    expect(mergeStored({ hordeScenery: 1.5 }).hordeScenery).toBeNull();
  });

  it('outlives a progress reset', () => {
    const options = { ...DEFAULT_HORDE_OPTIONS, density: 'swarm' as const };
    useSaveStore.getState().setHordeOptions(options, 2);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState()).toMatchObject({ hordeOptions: options, hordeScenery: 2 });
  });
});

describe('save v4 (stats)', () => {
  it("seeds a v3 save's stats from heroStats and keeps everything else", () => {
    const v3 = {
      save: {
        ...newSave('kavis', 1),
        heroStats: { kavis: { kills: 40, damageTaken: 9 }, bia: { kills: 3, damageTaken: 0 } },
        kills: { piacava: 2 },
        bestScores: { 0: 1200 },
      },
      muted: true,
      hordeScenery: 2,
    };
    const merged = mergeStored(migrateStored(v3, 3));
    expect(merged.save.stats).toEqual({ kavis: { kills: 40, damageTaken: 9 }, bia: { kills: 3 } });
    expect(merged.save).not.toHaveProperty('heroStats');
    expect(merged.save).toMatchObject({ who: 'kavis', kills: { piacava: 2 }, bestScores: { 0: 1200 } });
    expect(merged).toMatchObject({ muted: true, hordeScenery: 2 });
    expect(migrateStored(v3, SAVE_VERSION)).toBe(v3);
  });

  it('a progress reset clears stats; a roster switch keeps them', () => {
    const store = useSaveStore.getState();
    store.recordStats({ kavis: { kills: 5, bestScore: 100 } });
    store.recordStats({ kavis: { kills: 2, bestScore: 50 } });
    expect(useSaveStore.getState().save.stats).toEqual({ kavis: { kills: 7, bestScore: 100 } });
    useSaveStore.getState().resetForRoster('extended');
    expect(useSaveStore.getState().save.stats).toEqual({ kavis: { kills: 7, bestScore: 100 } });
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().save.stats).toEqual({});
  });
});
