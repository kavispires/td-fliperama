import { beforeEach, describe, expect, it } from 'vitest';
import { initialSave, useSaveStore } from './useSaveStore';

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
