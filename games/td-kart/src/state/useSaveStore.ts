import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ITEM_TYPES } from '../engine/constants';
import {
  applyBossWin,
  applyGpRace,
  awardTrophy,
  defaultProgress,
  type Progress,
  type RaceOutcome,
  recordTimeTrial,
  type Trophy,
} from '../engine/progression';
import { ALL_PLAYABLE_IDS, ALL_RACER_IDS } from '../engine/racers';
import { CUP_IDS, TRACK_IDS } from '../engine/tracks';
import type { CupId, EngineClass, ItemType, RacerId, TrackId } from '../engine/types';

export const STORAGE_KEY = 'td-kart:v1';

export const CC_CLASSES: readonly EngineClass[] = ['50cc', '100cc', '150cc', '200cc'];

/** The last Single Race / Time Trial / Grand Prix choices, remembered between visits. */
export interface RaceSetup {
  racer: RacerId | null;
  cc: EngineClass;
  equalStats: boolean;
  trackId: TrackId;
  cup: CupId;
  /** After the boss win: race Fliperama Prism with the full 8-kart grid instead of the 1v1. */
  rainbow8: boolean;
}

export interface SaveData {
  progress: Progress;
  setup: RaceSetup;
  /** Touch screens: hold the gas automatically. */
  autoGas: boolean;
  /** The items boxes hand out in every race (Settings); at least one. */
  enabledItems: ItemType[];
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
}

interface SaveStore extends SaveData {
  /** First launch: "Who are you?" — that racer becomes the only unlocked one. */
  chooseStarter: (id: RacerId) => void;
  setSetup: (setup: Partial<RaceSetup>) => void;
  /** Applies one Grand Prix race result (recruits, cleared courses). */
  recordGpRace: (trackId: TrackId, player: RacerId, rank: number) => RaceOutcome;
  awardCupTrophy: (cup: CupId, cc: EngineClass, place: number) => Trophy | null;
  winBoss: () => void;
  recordTrial: (
    trackId: TrackId,
    cc: EngineClass,
    lapMs: number,
    totalMs: number,
  ) => { lap: boolean; total: boolean };
  setUnlockAll: (on: boolean) => void;
  setAutoGas: (on: boolean) => void;
  setItemEnabled: (item: ItemType, on: boolean) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  /** Erases progress and setup (back to "Who are you?"); keeps sound and touch settings. */
  resetSave: () => void;
  /**
   * The hub switched rosters: back to "Who are you?" with no recruits, cleared courses, boss win or
   * Party Mode, tagged with the new roster. Keeps best times, cup trophies and every setting.
   */
  resetForRoster: (mode: RosterMode) => void;
}

export const DEFAULT_SETUP: RaceSetup = {
  racer: null,
  cc: '100cc',
  equalStats: false,
  trackId: 'soccer_pitch',
  cup: 'cup_1',
  rainbow8: false,
};

export const initialSave: SaveData = {
  progress: defaultProgress(),
  setup: DEFAULT_SETUP,
  autoGas: true,
  enabledItems: [...ITEM_TYPES],
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function oneOf<T>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

const TROPHIES: readonly Trophy[] = ['gold', 'silver', 'bronze'];
const ms = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null;

/** Track ids from before a rename, mapped to the current ones. */
const LEGACY_TRACK_IDS: Readonly<Record<string, TrackId>> = {
  bias_pitch: 'soccer_pitch',
  sertao_dustway: 'rural_lands',
};
const legacyTrack = (id: unknown) => (typeof id === 'string' ? (LEGACY_TRACK_IDS[id] ?? id) : id);
const legacyKey = (track: TrackId) =>
  Object.keys(LEGACY_TRACK_IDS).find((old) => LEGACY_TRACK_IDS[old] === track);

/** Fills every missing or invalid field so older or hand-edited saves still load. */
export function sanitizeProgress(raw: unknown): Progress {
  const saved = record(raw);
  const starterId = oneOf(saved.starterId, ALL_PLAYABLE_IDS, null);
  const racers = Array.isArray(saved.unlockedRacers) ? saved.unlockedRacers : [];
  const unlockedRacers = ALL_RACER_IDS.filter((id) => racers.includes(id) || id === starterId);
  const tracks = Array.isArray(saved.clearedTracks) ? saved.clearedTracks.map(legacyTrack) : [];
  const cupTrophies: Record<string, Trophy> = {};
  const trophies = record(saved.cupTrophies);
  for (const cup of CUP_IDS)
    for (const cc of CC_CLASSES) {
      const trophy = oneOf(trophies[`${cup}_${cc}`], TROPHIES, null);
      if (trophy) cupTrophies[`${cup}_${cc}`] = trophy;
    }
  const bestTimesMs: Progress['bestTimesMs'] = {};
  const times = record(saved.bestTimesMs);
  for (const track of TRACK_IDS)
    for (const cc of CC_CLASSES) {
      const old = legacyKey(track);
      const entry = record(times[`${track}_${cc}`] ?? (old ? times[`${old}_${cc}`] : undefined));
      const lap = ms(entry.lap);
      const total = ms(entry.total);
      if (lap && total) bestTimesMs[`${track}_${cc}`] = { lap, total };
    }
  return {
    rosterMode: savedRosterMode(saved.rosterMode),
    starterId,
    unlockedRacers: starterId ? unlockedRacers : [],
    clearedTracks: TRACK_IDS.filter((id) => tracks.includes(id)),
    cupTrophies,
    bestTimesMs,
    bossDefeated: saved.bossDefeated === true,
    rainbow8KartUnlocked: saved.rainbow8KartUnlocked === true,
    unlockAllPartyMode: saved.unlockAllPartyMode === true,
  };
}

/** Known items in their canonical order; an empty or missing list means every item. */
export function sanitizeItems(raw: unknown): ItemType[] {
  const list = Array.isArray(raw) ? raw : [];
  const items = ITEM_TYPES.filter((item) => list.includes(item));
  return items.length ? items : [...ITEM_TYPES];
}

export function sanitizeSetup(raw: unknown): RaceSetup {
  const saved = record(raw);
  return {
    racer: oneOf(saved.racer, ALL_RACER_IDS, null),
    cc: oneOf(saved.cc, CC_CLASSES, DEFAULT_SETUP.cc),
    equalStats: saved.equalStats === true,
    trackId: oneOf(legacyTrack(saved.trackId), TRACK_IDS, DEFAULT_SETUP.trackId),
    cup: oneOf(saved.cup, CUP_IDS, DEFAULT_SETUP.cup),
    rainbow8: saved.rainbow8 === true,
  };
}

const cloneProgress = (p: Progress): Progress => ({
  ...p,
  unlockedRacers: [...p.unlockedRacers],
  clearedTracks: [...p.clearedTracks],
  cupTrophies: { ...p.cupTrophies },
  bestTimesMs: { ...p.bestTimesMs },
});

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => {
      /** Runs a progression mutation on a copy and stores it. */
      const update = <T>(fn: (p: Progress) => T): T => {
        const progress = cloneProgress(get().progress);
        const result = fn(progress);
        set({ progress });
        return result;
      };
      return {
        ...initialSave,
        chooseStarter: (id) =>
          set({
            progress: {
              ...defaultProgress(id, get().progress.rosterMode),
              unlockAllPartyMode: get().progress.unlockAllPartyMode,
            },
            setup: { ...get().setup, racer: id },
          }),
        setSetup: (setup) => set({ setup: sanitizeSetup({ ...get().setup, ...setup }) }),
        recordGpRace: (trackId, player, rank) => update((p) => applyGpRace(p, trackId, player, rank)),
        awardCupTrophy: (cup, cc, place) => update((p) => awardTrophy(p, cup, cc, place)),
        winBoss: () => update(applyBossWin),
        recordTrial: (trackId, cc, lapMs, totalMs) =>
          update((p) => recordTimeTrial(p, trackId, cc, lapMs, totalMs)),
        setUnlockAll: (on) =>
          update((p) => {
            p.unlockAllPartyMode = on;
          }),
        setAutoGas: (autoGas) => set({ autoGas }),
        setItemEnabled: (item, on) =>
          set(({ enabledItems }) => {
            const next = ITEM_TYPES.filter((i) => (i === item ? on : enabledItems.includes(i)));
            return next.length ? { enabledItems: next } : {};
          }),
        toggleMute: () => set((state) => ({ muted: !state.muted })),
        setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
        resetSave: () => {
          const { muted, musicVolume, effectsVolume, autoGas, enabledItems } = get();
          set({
            ...initialSave,
            progress: defaultProgress(null, get().progress.rosterMode),
            muted,
            musicVolume,
            effectsVolume,
            autoGas,
            enabledItems,
          });
        },
        resetForRoster: (mode) => {
          const { progress, setup } = get();
          set({
            progress: {
              ...defaultProgress(null, mode),
              cupTrophies: { ...progress.cupTrophies },
              bestTimesMs: { ...progress.bestTimesMs },
            },
            setup: { ...setup, racer: null, rainbow8: false },
          });
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ progress, setup, autoGas, enabledItems, muted, musicVolume, effectsVolume }) => ({
        progress,
        setup,
        autoGas,
        enabledItems,
        muted,
        musicVolume,
        effectsVolume,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          progress: sanitizeProgress(saved.progress),
          setup: sanitizeSetup(saved.setup),
          autoGas: saved.autoGas !== false,
          enabledItems: sanitizeItems(saved.enabledItems),
          muted: saved.muted === true,
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
        };
      },
    },
  ),
);
