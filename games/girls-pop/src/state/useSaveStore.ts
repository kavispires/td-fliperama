import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type GirlId, type GirlOutfit, isGirl, isOutfitOf } from '../engine/girls';
import type { GameMode, GameSpeed } from '../engine/types';
import { BIA_SKINS, type BiaSkin } from '../renderer/biaSprite';

export const STORAGE_KEY = 'girls-pop:v1';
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
  /** Highest Tour stage index the player has reached (and can start from). */
  furthestStage: number;
  toursCompleted: number;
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
}

interface SaveStore extends SaveData {
  recordRun: (mode: GameMode, score: number, panicLevel?: number) => boolean;
  reachStage: (index: number) => void;
  completeTour: () => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  setSkin: (skin: BiaSkin) => void;
  setGirl: (girl: GirlId) => void;
  /** Sets the outfit of whoever `girl` is. */
  setOutfit: (girl: GirlId, outfit: GirlOutfit) => void;
  setSpeed: (speed: GameSpeed) => void;
  /** Erases scores and unlocked stages; keeps sound settings, speed and the girls' looks. */
  resetSave: () => void;
}

export const initialSave: SaveData = {
  highScores: { tour: 0, panic: 0 },
  bestPanicLevel: 0,
  furthestStage: 0,
  toursCompleted: 0,
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
  skin: 'dress',
  girl: 'bia',
  outfits: { alessia: 'jersey', liana: 'dress' },
  speed: 'normal',
};

const SPEEDS: readonly GameSpeed[] = ['slow', 'normal', 'fast'];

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
      recordRun: (mode, score, panicLevel) => {
        const { highScores, bestPanicLevel } = get();
        const isRecord = score > highScores[mode];
        set({
          highScores: isRecord ? { ...highScores, [mode]: score } : highScores,
          bestPanicLevel: mode === 'panic' ? Math.max(bestPanicLevel, panicLevel ?? 0) : bestPanicLevel,
        });
        return isRecord;
      },
      reachStage: (index) => set((state) => ({ furthestStage: Math.max(state.furthestStage, index) })),
      completeTour: () => set((state) => ({ toursCompleted: state.toursCompleted + 1 })),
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
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, skin, girl, outfits, speed } = get();
        for (const key of LEGACY_STORAGE_KEYS) localStorage.removeItem(key);
        set({ ...initialSave, muted, musicVolume, effectsVolume, skin, girl, outfits, speed });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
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
        muted,
        musicVolume,
        effectsVolume,
        skin,
        girl,
        outfits,
        speed,
      }) => ({
        highScores,
        bestPanicLevel,
        furthestStage,
        toursCompleted,
        muted,
        musicVolume,
        effectsVolume,
        skin,
        girl,
        outfits,
        speed,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          ...saved,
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
        };
      },
    },
  ),
);
