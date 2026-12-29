import { describe, expect, it } from 'vitest';
import { initialSave, mergeSave, useSaveStore } from './useSaveStore';

describe('useSaveStore sound settings', () => {
  it('sanitizes persisted mute and volumes', () => {
    const merged = mergeSave({ muted: 'yes', musicVolume: 140.4, effectsVolume: Number.NaN }, initialSave);
    expect(merged.muted).toBe(false);
    expect(merged.musicVolume).toBe(100);
    expect(merged.effectsVolume).toBe(100);
    expect(mergeSave({ musicVolume: -5, effectsVolume: 42.6 }, initialSave)).toMatchObject({
      musicVolume: 0,
      effectsVolume: 43,
    });
    expect(mergeSave(null, initialSave).musicVolume).toBe(100);
  });

  it('clamps volume changes and keeps sound settings through a progress reset', () => {
    const save = useSaveStore.getState();
    save.setVolume('musicVolume', 250);
    save.setVolume('effectsVolume', 35);
    save.toggleMute();
    save.unlockTopping('velvet_mug');
    useSaveStore.getState().resetProgress();
    const after = useSaveStore.getState();
    expect(after).toMatchObject({ musicVolume: 100, effectsVolume: 35, muted: true });
    expect(after.ownedToppings).toEqual(initialSave.ownedToppings);
  });
});
