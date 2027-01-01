import { describe, expect, it } from 'vitest';
import { mergeStored, migrateSave, useSaveStore } from './useSaveStore';

describe('roster switch', () => {
  it('older saves load as Classic and Extended saves keep their branch node', () => {
    expect(mergeStored({ save: { starterId: 'kavis' } }).save.rosterMode).toBe('classic');
    const extended = mergeStored({ save: { starterId: 'liana', rosterMode: 'extended' }, node: 10 });
    expect(extended.save).toMatchObject({
      rosterMode: 'extended',
      starterId: 'liana',
      unlockedIds: ['liana'],
    });
    expect(extended.save.bossOrder).toHaveLength(11);
    expect(extended.node).toBe(10);
    expect(mergeStored({ save: { starterId: 'kavis' }, node: 10 }).node).toBe(0);
  });

  it('resetForRoster restarts the campaign but keeps the sound settings', () => {
    const store = useSaveStore.getState();
    store.chooseStarter('kavis');
    store.setUnlockAll(true);
    store.setNode(4);
    store.markStorySeen(['prologue']);
    store.setVolume('musicVolume', 40);
    if (!useSaveStore.getState().muted) store.toggleMute();

    useSaveStore.getState().resetForRoster('extended');
    const after = useSaveStore.getState();
    expect(after.save).toMatchObject({
      rosterMode: 'extended',
      starterId: null,
      bossOrder: [],
      unlockedIds: [],
      unlockAllPartyMode: false,
    });
    expect(after.node).toBe(0);
    expect(after.storySeen).toEqual([]);
    expect(after.muted).toBe(true);
    expect(after.musicVolume).toBe(40);

    after.chooseStarter('mateus');
    const started = useSaveStore.getState().save;
    expect(started).toMatchObject({ rosterMode: 'extended', starterId: 'mateus' });
    expect(started.bossOrder).toHaveLength(11);

    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().save.rosterMode).toBe('extended');
  });
});

describe('stats', () => {
  it('version 1 saves migrate with empty stats and keep everything else', () => {
    const v1 = { save: { starterId: 'kavis' }, node: 0, muted: true, storySeen: ['prologue'] };
    const migrated = migrateSave(v1, 1);
    expect(migrated).toEqual({ ...v1, stats: {} });
    const state = mergeStored(migrated);
    expect(state.stats).toEqual({});
    expect(state.muted).toBe(true);
    expect(state.save.starterId).toBe('kavis');
  });

  it('sanitizes stored stats', () => {
    const state = mergeStored({
      stats: { kavis: { stomps: 3, crits: -1, bogus: 4 }, nobody: { stomps: 1 } },
    });
    expect(state.stats).toEqual({ kavis: { stomps: 3 } });
  });

  it('records merge, roster switches keep them and a reset clears them', () => {
    const store = useSaveStore.getState();
    store.resetSave();
    store.recordStats({ kavis: { stomps: 2, fastestWinMs: 90000 } });
    useSaveStore.getState().recordStats({ kavis: { stomps: 1, fastestWinMs: 70000 } });
    expect(useSaveStore.getState().stats).toEqual({ kavis: { stomps: 3, fastestWinMs: 70000 } });
    useSaveStore.getState().resetForRoster('classic');
    expect(useSaveStore.getState().stats.kavis?.stomps).toBe(3);
    useSaveStore.getState().resetSave();
    expect(useSaveStore.getState().stats).toEqual({});
  });
});
