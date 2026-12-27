import type { RosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  applyClear,
  type ClearOutcome,
  EXTENDED_NODE_COUNT,
  emptySave,
  newSave,
  nodeCount,
  playableIds,
  sanitizeSave,
} from '../engine/overworld';
import { freshSeed } from '../engine/prng';
import type { CharacterId, RegularId, SaveData } from '../engine/types';

export const STORAGE_KEY = 'boss-battles:v1';

export interface StoredState {
  save: SaveData;
  /** Overworld node the chibi hero stands on. */
  node: number;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** Story slides already shown on this save (`prologue`, `before:<id>`, `after:<id>`, `final`, `ending`). */
  storySeen: string[];
}

interface SaveStore extends StoredState {
  /** First launch / after a reset: "Who are you?" — shuffles the other friends into a fresh map. */
  chooseStarter: (id: RegularId) => void;
  recordClear: (bossId: CharacterId, noHit: boolean) => ClearOutcome;
  /** Phase 4 of the final boss was reached: offer "Retry Phase 4" after a defeat. */
  setCheckpoint: (on: boolean) => void;
  setActiveHero: (id: CharacterId) => void;
  setNode: (node: number) => void;
  setUnlockAll: (on: boolean) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  markStorySeen: (keys: string[]) => void;
  /** Erases progress (back to "Who are you?"); keeps sound settings and the roster mode. */
  resetSave: () => void;
  /** The hub's roster changed: an empty save tagged with `mode` (Party Mode off); keeps sound settings. */
  resetForRoster: (mode: RosterMode) => void;
}

export const initialState: StoredState = {
  save: emptySave(),
  node: 0,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  storySeen: [],
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function nodeIndex(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < EXTENDED_NODE_COUNT
    ? value
    : 0;
}

/** Validates a persisted blob (older, partial or hand-edited) back into a well-formed state. */
export function mergeStored(persisted: unknown): StoredState {
  const saved = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<StoredState>;
  const save = sanitizeSave(saved.save);
  return {
    save,
    node: save.starterId && nodeIndex(saved.node) < nodeCount(save) ? nodeIndex(saved.node) : 0,
    muted: saved.muted === true,
    musicVolume: volumePercent(saved.musicVolume),
    effectsVolume: volumePercent(saved.effectsVolume),
    storySeen: save.starterId
      ? [
          ...new Set(
            (Array.isArray(saved.storySeen) ? saved.storySeen : []).filter((k) => typeof k === 'string'),
          ),
        ]
      : [],
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      chooseStarter: (id) => {
        const { save } = get();
        set({
          save: newSave(id, freshSeed(), save.unlockAllPartyMode, save.rosterMode),
          node: 0,
          storySeen: [],
        });
      },
      recordClear: (bossId, noHit) => {
        const outcome = applyClear(get().save, bossId, noHit);
        set({ save: outcome.save });
        return outcome;
      },
      setCheckpoint: (on) => set({ save: { ...get().save, finalBossCheckpointPhase4: on } }),
      setActiveHero: (id) => {
        const save = get().save;
        if ((playableIds(save) as string[]).includes(id)) set({ save: { ...save, activeHeroId: id } });
      },
      setNode: (node) => set({ node: nodeIndex(node) }),
      setUnlockAll: (on) => set({ save: sanitizeSave({ ...get().save, unlockAllPartyMode: on }) }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      markStorySeen: (keys) => set((state) => ({ storySeen: [...new Set([...state.storySeen, ...keys])] })),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, save } = get();
        set({ ...initialState, save: emptySave(save.rosterMode), muted, musicVolume, effectsVolume });
      },
      resetForRoster: (mode) => {
        const { muted, musicVolume, effectsVolume, save } = get();
        set({
          ...initialState,
          save: { ...emptySave(mode), muted: save.muted },
          muted,
          musicVolume,
          effectsVolume,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ save, node, muted, musicVolume, effectsVolume, storySeen }) => ({
        save,
        node,
        muted,
        musicVolume,
        effectsVolume,
        storySeen,
      }),
      merge: (persisted, current) => ({ ...current, ...mergeStored(persisted) }),
    },
  ),
);
