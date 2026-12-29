import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MAX_LEVEL, STARTING_TOPPINGS } from '../engine/constants';
import type { DayResult, GameMode, ToppingLevel } from '../engine/types';

export const STORAGE_KEY = 'flaviane-mugs:v1';

export interface SaveData {
  /** Highest stop index the player can start, shared across modes. */
  unlockedCity: number;
  ownedToppings: string[];
  toppingLevels: Record<string, ToppingLevel>;
  /** Last bay assignment per stop id. */
  kitchenSetups: Record<string, string[]>;
  bestCityScores: Record<GameMode, Record<string, number>>;
  /** Stop runs finished, counting repeats. */
  citiesCleared: number;
  /** Indexes of the stops cleared at least once (any mode). */
  clearedCities: number[];
  muted: boolean;
  /** Settings sliders, 0–100. The game has no soundtrack, so Music sets the jingles. */
  musicVolume: number;
  effectsVolume: number;
}

interface SaveStore extends SaveData {
  applyDayResult: (result: DayResult) => void;
  recordCity: (mode: GameMode, cityId: string, cityIndex: number, score: number) => boolean;
  unlockTopping: (id: string) => void;
  saveKitchenSetup: (cityId: string, toppings: string[]) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  /** Erases progress; keeps sound settings. */
  resetProgress: () => void;
}

export const initialSave: SaveData = {
  unlockedCity: 0,
  ownedToppings: [...STARTING_TOPPINGS],
  toppingLevels: {},
  kitchenSetups: {},
  bestCityScores: { speed: {}, memory: {}, simon_says: {} },
  citiesCleared: 0,
  clearedCities: [],
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
};

export function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

/** Loads a stored save over the defaults; sound settings are validated so older or hand-edited saves load. */
export function mergeSave<T extends SaveData>(persisted: unknown, current: T): T {
  const saved = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<SaveData>;
  return {
    ...current,
    ...saved,
    muted: saved.muted === true,
    musicVolume: volumePercent(saved.musicVolume),
    effectsVolume: volumePercent(saved.effectsVolume),
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      applyDayResult: (result) =>
        set((state) => {
          const toppingLevels = { ...state.toppingLevels };
          for (const [id, level] of Object.entries(result.toppingLevels)) {
            toppingLevels[id] = Math.min(MAX_LEVEL, Math.max(toppingLevels[id] ?? 1, level)) as ToppingLevel;
          }
          return { toppingLevels };
        }),
      /** Saves a finished stop run, unlocks the next stop, and returns true for a new best. */
      recordCity: (mode, cityId, cityIndex, score) => {
        const { bestCityScores, unlockedCity, citiesCleared, clearedCities } = get();
        const previous = bestCityScores[mode][cityId] ?? 0;
        const isRecord = score > previous;
        set({
          bestCityScores: isRecord
            ? { ...bestCityScores, [mode]: { ...bestCityScores[mode], [cityId]: score } }
            : bestCityScores,
          unlockedCity: Math.max(unlockedCity, Math.min(11, cityIndex + 1)),
          citiesCleared: citiesCleared + 1,
          clearedCities: clearedCities.includes(cityIndex)
            ? clearedCities
            : [...clearedCities, cityIndex].sort((a, b) => a - b),
        });
        return isRecord;
      },
      unlockTopping: (id) =>
        set((state) =>
          state.ownedToppings.includes(id) ? state : { ownedToppings: [...state.ownedToppings, id] },
        ),
      saveKitchenSetup: (cityId, toppings) =>
        set((state) => ({ kitchenSetups: { ...state.kitchenSetups, [cityId]: toppings } })),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      resetProgress: () => {
        const { muted, musicVolume, effectsVolume } = get();
        set({ ...initialSave, muted, musicVolume, effectsVolume });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): SaveData => ({
        unlockedCity: state.unlockedCity,
        ownedToppings: state.ownedToppings,
        toppingLevels: state.toppingLevels,
        kitchenSetups: state.kitchenSetups,
        bestCityScores: state.bestCityScores,
        citiesCleared: state.citiesCleared,
        clearedCities: state.clearedCities,
        muted: state.muted,
        musicVolume: state.musicVolume,
        effectsVolume: state.effectsVolume,
      }),
      merge: mergeSave,
    },
  ),
);
