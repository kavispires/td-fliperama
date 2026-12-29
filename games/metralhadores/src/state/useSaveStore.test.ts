import { describe, expect, it } from 'vitest';
import { DEFAULT_HORDE_OPTIONS } from '../engine/hordeOptions';
import { mergeStored, useSaveStore } from './useSaveStore';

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
