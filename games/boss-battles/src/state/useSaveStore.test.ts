import { describe, expect, it } from 'vitest';
import { mergeStored, useSaveStore } from './useSaveStore';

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
