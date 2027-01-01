import { mergeStatBooks, sanitizeStatBook } from '@shared/stats';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { GIRLS, type GirlId, type GirlOutfit, isGirl, isOutfitOf } from '../engine/girls';
import { STAGES_PER_TOUR, TOUR_IDS, TOURS } from '../engine/stages';
import { type GirlStats, STAT_BESTS, STAT_KEYS } from '../engine/stats';
import type { GameMode, GameSpeed, TourId } from '../engine/types';
import { BIA_SKINS, type BiaSkin } from '../renderer/biaSprite';

export const STORAGE_KEY = 'girls-pop:v1';
/** Persist version: 2 added per-girl lifetime stats. */
export const SAVE_VERSION = 2;
/** Saves from when the game was Bia Pop!, then Pop Rush; the newest one is read if there is no Girls Pop! save yet. */
export const LEGACY_STORAGE_KEYS = ['bia-pop:v1', 'pop-rush:v1'] as const;

function readLegacySave(): string | null {
  for (const key of LEGACY_STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) return value;
  }
  return null;
}

export interface SaveData {
  highScores: Record<GameMode, number>;
  bestPanicLevel: number;
  /** Legacy (single-Tour saves): Classic progress now lives in `furthestStageByTour.classic`. */
  furthestStage: number;
  /** How many times any Tour has been beaten. */
  toursCompleted: number;
  /** Per Tour: the furthest stage reached (0…9, within that Tour), which the player can start from. */
  furthestStageByTour: Record<TourId, number>;
  /** Tours beaten at least once; each one unlocks the next. */
  completedTours: TourId[];
  /** Best score per Tour (`highScores.tour` keeps the best across all of them). */
  highScoresByTour: Record<TourId, number>;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
  /** Bia's outfit, picked on the title screen. */
  skin: BiaSkin;
  /** Who plays (Alessia and Liana need the Extended Roster; otherwise Bia plays). */
  girl: GirlId;
  /** Alessia's and Liana's outfits. */
  outfits: { alessia: GirlOutfit<'alessia'>; liana: GirlOutfit<'liana'> };
  /** Settings: how fast the game runs. */
  speed: GameSpeed;
  /** Lifetime numbers per girl (the Stats screen). */
  stats: GirlStats;
}

interface SaveStore extends SaveData {
  /** Saves a finished run (a Tour run's score also counts for that Tour); returns true for a new record. */
  recordRun: (mode: GameMode, score: number, panicLevel?: number, tour?: TourId) => boolean;
  /** Unlocks starting from stage `local` (0…9) of `tour`. */
  reachStage: (tour: TourId, local: number) => void;
  completeTour: (tour: TourId) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setSkin: (skin: BiaSkin) => void;
  setGirl: (girl: GirlId) => void;
  /** Sets the outfit of whoever `girl` is. */
  setOutfit: (girl: GirlId, outfit: GirlOutfit) => void;
  setSpeed: (speed: GameSpeed) => void;
  /** Adds one run's per-girl stats to the lifetime totals. */
  recordStats: (run: GirlStats) => void;
  /** Erases scores, unlocked stages and stats; keeps sound settings, speed and the girls' looks. */
  resetSave: () => void;
}

export const initialSave: SaveData = {
  highScores: { tour: 0, panic: 0 },
  bestPanicLevel: 0,
  furthestStage: 0,
  toursCompleted: 0,
  furthestStageByTour: { classic: 0, encore: 0, superstar: 0 },
  completedTours: [],
  highScoresByTour: { classic: 0, encore: 0, superstar: 0 },
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  skin: 'dress',
  girl: 'bia',
  outfits: { alessia: 'jersey', liana: 'dress' },
  speed: 'normal',
  stats: {},
};

const SPEEDS: readonly GameSpeed[] = ['slow', 'normal', 'fast'];

/** Classic is always open; the others need the previous Tour beaten. */
export function isTourUnlocked(save: Pick<SaveData, 'completedTours'>, tour: TourId): boolean {
  const requires = TOURS[tour].requires;
  return requires === null || save.completedTours.includes(requires);
}

const count = (value: unknown, max = Number.POSITIVE_INFINITY): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;

/**
 * Upgrades a save to per-Tour progress. Single-Tour saves (Classic only) move their furthest stage and Tour
 * record into Classic, and a past win unlocks Encore. Safe to run on an already-upgraded save.
 */
export function migrateTours(
  saved: Partial<SaveData>,
): Pick<SaveData, 'furthestStageByTour' | 'completedTours' | 'highScoresByTour'> {
  const byTour = (saved.furthestStageByTour ?? {}) as Partial<Record<TourId, number>>;
  const scores = (saved.highScoresByTour ?? {}) as Partial<Record<TourId, number>>;
  const furthestStageByTour = Object.fromEntries(
    TOUR_IDS.map((id) => [id, count(byTour[id], STAGES_PER_TOUR - 1)]),
  ) as Record<TourId, number>;
  furthestStageByTour.classic = Math.max(
    furthestStageByTour.classic,
    count(saved.furthestStage, STAGES_PER_TOUR - 1),
  );
  const highScoresByTour = Object.fromEntries(TOUR_IDS.map((id) => [id, count(scores[id])])) as Record<
    TourId,
    number
  >;
  if (saved.highScoresByTour === undefined) highScoresByTour.classic = count(saved.highScores?.tour);
  const completed = new Set(
    (Array.isArray(saved.completedTours) ? saved.completedTours : []).filter((id) => TOUR_IDS.includes(id)),
  );
  if (count(saved.toursCompleted) >= 1) completed.add('classic');
  return {
    furthestStageByTour,
    completedTours: TOUR_IDS.filter((id) => completed.has(id)),
    highScoresByTour,
  };
}

/** Keeps only real numbers for known girls and stats. */
export function sanitizeStats(raw: unknown): GirlStats {
  return sanitizeStatBook(raw, GIRLS, STAT_KEYS);
}

/** Upgrades an older persisted save. Version 1 (before stats): stats start at zero; everything else stays. */
export function migrateSave(persisted: unknown, version: number): unknown {
  if (version >= SAVE_VERSION || !persisted || typeof persisted !== 'object') return persisted;
  return { ...persisted, stats: {} };
}

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      /** Saves a finished run; returns true for a new high score. */
      recordRun: (mode, score, panicLevel, tour) => {
        const { highScores, bestPanicLevel, highScoresByTour } = get();
        const tourRecord = mode === 'tour' && tour !== undefined && score > highScoresByTour[tour];
        const isRecord = mode === 'tour' && tour !== undefined ? tourRecord : score > highScores[mode];
        set({
          highScores: score > highScores[mode] ? { ...highScores, [mode]: score } : highScores,
          highScoresByTour:
            tourRecord && tour !== undefined ? { ...highScoresByTour, [tour]: score } : highScoresByTour,
          bestPanicLevel: mode === 'panic' ? Math.max(bestPanicLevel, panicLevel ?? 0) : bestPanicLevel,
        });
        return isRecord;
      },
      reachStage: (tour, local) =>
        set((state) => ({
          furthestStageByTour: {
            ...state.furthestStageByTour,
            [tour]: Math.min(STAGES_PER_TOUR - 1, Math.max(state.furthestStageByTour[tour], local)),
          },
        })),
      completeTour: (tour) =>
        set((state) => ({
          toursCompleted: state.toursCompleted + 1,
          completedTours: state.completedTours.includes(tour)
            ? state.completedTours
            : TOUR_IDS.filter((id) => id === tour || state.completedTours.includes(id)),
        })),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      setSkin: (skin) => set({ skin }),
      setGirl: (girl) => set({ girl }),
      setOutfit: (girl, outfit) =>
        set((state) => {
          if (!isOutfitOf(girl, outfit)) return {};
          if (girl === 'bia') return { skin: outfit as BiaSkin };
          return { outfits: { ...state.outfits, [girl]: outfit } };
        }),
      setSpeed: (speed) => set({ speed }),
      recordStats: (run) => set((state) => ({ stats: mergeStatBooks(state.stats, run, STAT_BESTS) })),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, skin, girl, outfits, speed } = get();
        for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key);
        set({ ...initialSave, muted, musicVolume, effectsVolume, skin, girl, outfits, speed });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SAVE_VERSION,
      migrate: (persisted, version) => migrateSave(persisted, version) as SaveStore,
      storage: createJSONStorage(() => ({
        getItem: (name) => localStorage.getItem(name) ?? readLegacySave(),
        setItem: (name, value) => localStorage.setItem(name, value),
        removeItem: (name) => localStorage.removeItem(name),
      })),
      partialize: ({
        highScores,
        bestPanicLevel,
        furthestStage,
        toursCompleted,
        furthestStageByTour,
        completedTours,
        highScoresByTour,
        muted,
        musicVolume,
        effectsVolume,
        skin,
        girl,
        outfits,
        speed,
        stats,
      }) => ({
        highScores,
        bestPanicLevel,
        furthestStage,
        toursCompleted,
        furthestStageByTour,
        completedTours,
        highScoresByTour,
        muted,
        musicVolume,
        effectsVolume,
        skin,
        girl,
        outfits,
        speed,
        stats,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
          ...migrateTours(saved),
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
          skin: BIA_SKINS.includes(saved.skin as BiaSkin) ? (saved.skin as BiaSkin) : 'dress',
          girl: isGirl(saved.girl) ? saved.girl : 'bia',
          outfits: {
            alessia: isOutfitOf('alessia', saved.outfits?.alessia)
              ? (saved.outfits.alessia as GirlOutfit<'alessia'>)
              : 'jersey',
            liana: isOutfitOf('liana', saved.outfits?.liana)
              ? (saved.outfits.liana as GirlOutfit<'liana'>)
              : 'dress',
          },
          speed: SPEEDS.includes(saved.speed as GameSpeed) ? (saved.speed as GameSpeed) : 'normal',
          stats: sanitizeStats(saved.stats),
        };
      },
    },
  ),
);
