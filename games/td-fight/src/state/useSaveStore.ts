import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import { mergeStatBooks, sanitizeStatBook } from '@shared/stats';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ALL_FIGHTER_IDS, isFighterId, rosterFighterIds } from '../engine/fighters';
import { type RunStats, STAT_BESTS, STAT_KEYS } from '../engine/stats';
import type { FighterId } from '../engine/types';

export const STORAGE_KEY = 'td-fight:v1';
/** Persist version: 2 added per-fighter lifetime stats. */
export const SAVE_VERSION = 2;

export interface SaveData {
  /** The hub roster this save was played with (missing = classic). */
  rosterMode: RosterMode;
  playerId: FighterId | null;
  unlockedIds: FighterId[];
  bossDefeated: boolean;
  arcadeClears: number;
  unlockAllPartyMode: boolean;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  exaggeratedBlood: boolean;
  /** Three quick taps of a button fire that button's special, no motion needed. */
  easySpecials: boolean;
  /** Lifetime numbers per fighter played (the Stats screen). */
  stats: RunStats;
}

export type VolumeChannel = 'musicVolume' | 'effectsVolume';

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 100;
}

interface SaveStore extends SaveData {
  choosePlayer: (id: FighterId) => void;
  /** Adds a recruit; returns true when they were not unlocked before. */
  unlock: (id: FighterId) => boolean;
  defeatBoss: () => void;
  setPartyMode: (on: boolean) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setExaggeratedBlood: (on: boolean) => void;
  setEasySpecials: (on: boolean) => void;
  /** Adds one match's player-1 stats to the lifetime totals. */
  recordStats: (run: RunStats) => void;
  /** Erases recruits, the boss win, clears and stats; keeps settings. */
  resetSave: () => void;
  /** The hub's roster changed: a fresh ladder (who you are, recruits, Party Mode); keeps records and settings. */
  resetForRoster: (mode: RosterMode) => void;
}

export const initialSave: SaveData = {
  rosterMode: 'classic',
  playerId: null,
  unlockedIds: [],
  bossDefeated: false,
  arcadeClears: 0,
  unlockAllPartyMode: false,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  exaggeratedBlood: false,
  easySpecials: false,
  stats: {},
};

/** Fighters selectable right now (everyone on the active roster in Unlock All mode). */
export function availableFighters(
  save: Pick<SaveData, 'unlockedIds' | 'unlockAllPartyMode'>,
  mode: RosterMode = 'classic',
): FighterId[] {
  const ids = rosterFighterIds(mode);
  if (save.unlockAllPartyMode) return [...ids];
  return ids.filter((id) => save.unlockedIds.includes(id));
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      choosePlayer: (id) => set({ playerId: id, unlockedIds: [id] }),
      unlock: (id) => {
        if (get().unlockedIds.includes(id)) return false;
        set((state) => ({ unlockedIds: [...state.unlockedIds, id] }));
        return true;
      },
      defeatBoss: () => set((state) => ({ bossDefeated: true, arcadeClears: state.arcadeClears + 1 })),
      setPartyMode: (on) => set({ unlockAllPartyMode: on }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      setExaggeratedBlood: (on) => set({ exaggeratedBlood: on }),
      setEasySpecials: (on) => set({ easySpecials: on }),
      recordStats: (run) => set((state) => ({ stats: mergeStatBooks(state.stats, run, STAT_BESTS) })),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, exaggeratedBlood, easySpecials, rosterMode } = get();
        set({
          ...initialSave,
          rosterMode,
          muted,
          musicVolume,
          effectsVolume,
          exaggeratedBlood,
          easySpecials,
        });
      },
      resetForRoster: (rosterMode) =>
        set({
          rosterMode,
          playerId: null,
          unlockedIds: [],
          unlockAllPartyMode: false,
          bossDefeated: false,
          arcadeClears: 0,
        }),
    }),
    {
      name: STORAGE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        rosterMode,
        playerId,
        unlockedIds,
        bossDefeated,
        arcadeClears,
        unlockAllPartyMode,
        muted,
        musicVolume,
        effectsVolume,
        exaggeratedBlood,
        easySpecials,
        stats,
      }) => ({
        rosterMode,
        playerId,
        unlockedIds,
        bossDefeated,
        arcadeClears,
        unlockAllPartyMode,
        muted,
        musicVolume,
        effectsVolume,
        exaggeratedBlood,
        easySpecials,
        stats,
      }),
      migrate: migrateSave,
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
          rosterMode: savedRosterMode(saved.rosterMode),
          playerId: isFighterId(saved.playerId) ? saved.playerId : null,
          unlockedIds: Array.isArray(saved.unlockedIds) ? saved.unlockedIds.filter(isFighterId) : [],
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
          exaggeratedBlood: saved.exaggeratedBlood === true,
          easySpecials: saved.easySpecials === true,
          stats: sanitizeStatBook(saved.stats, ALL_FIGHTER_IDS, STAT_KEYS),
        };
      },
    },
  ),
);

/** Version 1 (before stats): everything carries over and stats start at zero. */
export function migrateSave(persisted: unknown, version: number): unknown {
  const saved = persisted && typeof persisted === 'object' ? (persisted as Record<string, unknown>) : {};
  return version < 2 ? { ...saved, stats: {} } : saved;
}
