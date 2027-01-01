import type { RosterMode } from '@shared/rosterMode';
import { mergeStatBooks, sanitizeStatBook } from '@shared/stats';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ALL_CHARACTER_IDS } from '../engine/characters';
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
import { type HeroStatBook, STAT_BESTS, STAT_KEYS } from '../engine/stats';
import type { CharacterId, RegularId, SaveData } from '../engine/types';

export const STORAGE_KEY = 'boss-battles:v1';
/** Persist version: 2 added per-hero lifetime stats. */
export const SAVE_VERSION = 2;

export interface StoredState {
  save: SaveData;
  /** Overworld node the chibi hero stands on. */
  node: number;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** Story slides already shown on this save (`prologue`, `before:<id>`, `after:<id>`, `final`, `ending`). */
  storySeen: string[];
  /** Lifetime numbers per hero (the Stats screen). Kept across roster switches, cleared by a reset. */
  stats: HeroStatBook;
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
  /** Adds one fight's hero stats to the lifetime totals. */
  recordStats: (run: HeroStatBook) => void;
  /** Erases progress and stats (back to "Who are you?"); keeps sound settings and the roster mode. */
  resetSave: () => void;
  /** The hub's roster changed: an empty save tagged with `mode` (Party Mode off); keeps sound settings and stats. */
  resetForRoster: (mode: RosterMode) => void;
}

export const initialState: StoredState = {
  save: emptySave(),
  node: 0,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  storySeen: [],
  stats: {},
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
    stats: sanitizeStatBook(saved.stats, ALL_CHARACTER_IDS, STAT_KEYS),
  };
}

/** Version 1 (before stats): everything carries over and stats start at zero. */
export function migrateSave(persisted: unknown, version: number): unknown {
  if (version >= SAVE_VERSION || !persisted || typeof persisted !== 'object') return persisted;
  return { ...persisted, stats: {} };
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
      recordStats: (run) => set((state) => ({ stats: mergeStatBooks(state.stats, run, STAT_BESTS) })),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, save } = get();
        set({ ...initialState, save: emptySave(save.rosterMode), muted, musicVolume, effectsVolume });
      },
      resetForRoster: (mode) => {
        const { muted, musicVolume, effectsVolume, save, stats } = get();
        set({
          ...initialState,
          stats,
          save: { ...emptySave(mode), muted: save.muted },
          muted,
          musicVolume,
          effectsVolume,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => migrateSave(persisted, version) as SaveStore,
      partialize: ({ save, node, muted, musicVolume, effectsVolume, storySeen, stats }) => ({
        save,
        node,
        muted,
        musicVolume,
        effectsVolume,
        storySeen,
        stats,
      }),
      merge: (persisted, current) => ({ ...current, ...mergeStored(persisted) }),
    },
  ),
);
