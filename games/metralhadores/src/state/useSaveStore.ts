import type { RosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_HORDE_OPTIONS, sanitizeHordeOptions } from '../engine/hordeOptions';
import { freshSeed } from '../engine/prng';
import {
  addKills,
  addStats,
  addTonicKills,
  applyStageClear,
  type ClearOutcome,
  drinkTonic,
  emptySave,
  type Foe,
  migrateHeartsToQuarters,
  migrateHeroStats,
  migrateTwelveStages,
  newSave,
  playableCharacters,
  recordDebut,
  sanitizeSave,
  setTonicDue,
} from '../engine/progress';
import { STAGE_COUNT } from '../engine/stages';
import type { HeroBook } from '../engine/stats';
import type { CharacterId, HordeOptions, SaveData } from '../engine/types';

export const STORAGE_KEY = 'metralhadores:v1';

export interface StoredState {
  save: SaveData;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** The last Trophy Room horde options (like sound, they outlive a progress reset). */
  hordeOptions: HordeOptions;
  /** The last Trophy Room horde scenery (a stage index), or null for a random unlocked stage. */
  hordeScenery: number | null;
}

interface SaveStore extends StoredState {
  /** "Who are you?": `id` starts free and the others are shuffled into the stages' cages. */
  setWho: (id: CharacterId) => void;
  selectCharacter: (id: CharacterId) => void;
  /** `id` fell in a campaign run, so they rest through the next one (null: nobody is resting). */
  restCharacter: (id: CharacterId | null) => void;
  recordClear: (stage: number, score: number, hero?: CharacterId) => ClearOutcome;
  /** Adds a run's kills to the Trophy Room. */
  recordKills: (counts: Partial<Record<Foe, number>>) => void;
  /** Adds a run's per-friend numbers to the lifetime stats (the Stats screen). */
  recordStats: (run: HeroBook) => void;
  /** `id` starts their first campaign run on `stage` (it never offers them a Biotônico). */
  recordDebut: (id: CharacterId, stage: number) => void;
  /** A Biotônico bottle was drunk by `id` on `stage`: their boost is permanent. */
  recordTonic: (id: CharacterId, stage: number) => void;
  /** Adds a run's kills toward `id`'s free Biotônico bottles (`campaign`: not a Trophy Room horde). */
  recordTonicKills: (id: CharacterId, kills: number, campaign: boolean) => void;
  /** Ambushes `id` has won since their last bottle dropped. */
  recordTonicDue: (id: CharacterId, due: number) => void;
  setExaggeratedGoo: (on: boolean) => void;
  setUnlockAll: (on: boolean) => void;
  /** Records story slides as seen (played through or skipped). */
  markStorySeen: (keys: readonly string[]) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setHordeOptions: (options: HordeOptions, scenery: number | null) => void;
  /** Erases progress (back to "Who are you?"); keeps sound settings. */
  resetSave: () => void;
  /**
   * The hub switched rosters: back to "Who are you?" tagged with the new roster (cages, unlocks, Biotônico
   * boosts, stories and Party Mode reset). Keeps best scores, the Trophy Room, stats, goo and sound.
   */
  resetForRoster: (mode: RosterMode) => void;
}

export const initialState: StoredState = {
  save: emptySave(),
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  hordeOptions: DEFAULT_HORDE_OPTIONS,
  hordeScenery: null,
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

/** Validates a persisted blob (older, partial or hand-edited) back into a well-formed state. */
export function mergeStored(persisted: unknown): StoredState {
  const saved = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<StoredState>;
  return {
    save: sanitizeSave(saved.save),
    muted: saved.muted === true,
    musicVolume: volumePercent(saved.musicVolume),
    effectsVolume: volumePercent(saved.effectsVolume),
    hordeOptions: sanitizeHordeOptions(saved.hordeOptions),
    hordeScenery: sceneryIndex(saved.hordeScenery),
  };
}

/** Persist version: 2 quarter hearts, 3 the 12-stage campaign, 4 per-friend stats (seeded from `heroStats`). */
export const SAVE_VERSION = 4;

/** Brings a blob persisted at `version` up to `SAVE_VERSION` (`mergeStored` then validates it). */
export function migrateStored(persisted: unknown, version: number): unknown {
  const quarters = version < 2 ? migrateHeartsToQuarters(persisted) : persisted;
  const twelve = version < 3 ? migrateTwelveStages(quarters) : quarters;
  return version < 4 ? migrateHeroStats(twelve) : twelve;
}

function sceneryIndex(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < STAGE_COUNT
    ? value
    : null;
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      setWho: (id) => {
        const { exaggeratedGoo, unlockAllPartyMode, rosterMode } = get().save;
        set({ save: { ...newSave(id, freshSeed(), rosterMode), exaggeratedGoo, unlockAllPartyMode } });
      },
      selectCharacter: (id) => {
        const save = get().save;
        if (playableCharacters(save).includes(id)) set({ save: { ...save, selectedCharacter: id } });
      },
      restCharacter: (id) => set({ save: { ...get().save, resting: id } }),
      recordClear: (stage, score, hero) => {
        const outcome = applyStageClear(get().save, stage, score, hero);
        set({ save: outcome.save });
        return outcome;
      },
      recordKills: (counts) => set({ save: addKills(get().save, counts) }),
      recordStats: (run) => set({ save: addStats(get().save, run) }),
      recordDebut: (id, stage) => set({ save: recordDebut(get().save, id, stage) }),
      recordTonic: (id, stage) => set({ save: drinkTonic(get().save, id, stage) }),
      recordTonicKills: (id, kills, campaign) =>
        set({ save: addTonicKills(get().save, id, kills, campaign) }),
      recordTonicDue: (id, due) => set({ save: setTonicDue(get().save, id, due) }),
      setExaggeratedGoo: (on) => set({ save: { ...get().save, exaggeratedGoo: on } }),
      setUnlockAll: (on) => set({ save: sanitizeSave({ ...get().save, unlockAllPartyMode: on }) }),
      markStorySeen: (keys) => {
        const save = get().save;
        set({ save: { ...save, storySeen: [...new Set([...save.storySeen, ...keys])] } });
      },
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      setHordeOptions: (options, scenery) =>
        set({ hordeOptions: sanitizeHordeOptions(options), hordeScenery: sceneryIndex(scenery) }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume } = get();
        set({ save: emptySave(get().save.rosterMode), muted, musicVolume, effectsVolume });
      },
      resetForRoster: (mode) => {
        const { bestScores, kills, stats, exaggeratedGoo } = get().save;
        set({ save: { ...emptySave(mode), bestScores, kills, stats, exaggeratedGoo } });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SAVE_VERSION,
      migrate: (persisted, version) => migrateStored(persisted, version) as never,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ save, muted, musicVolume, effectsVolume, hordeOptions, hordeScenery }) => ({
        save,
        muted,
        musicVolume,
        effectsVolume,
        hordeOptions,
        hordeScenery,
      }),
      merge: (persisted, current) => ({ ...current, ...mergeStored(persisted) }),
    },
  ),
);
