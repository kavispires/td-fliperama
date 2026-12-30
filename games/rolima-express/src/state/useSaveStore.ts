import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ALL_FRIEND_IDS, friendIds } from '../engine/characters';
import { GOLDEN_CAR_STAMPS, RIVAL_COUNT, STAMPS_PER_RIDE } from '../engine/constants';
import { LEVEL_IDS } from '../engine/levels';
import type { EndlessResult, FriendId, LevelId, RideResult } from '../engine/types';

export const STORAGE_KEY = 'rolima-express:v1';

/**
 * One ride's card. The four stamps are `cleared` (finish arch; Top 3 in a race), `coins` (100 coins in one
 * run), `tarde` (all five letters in one run) and `golden` (the Golden Flaviane Mug). `firstPlace` upgrades
 * a race clear to a Gold Trophy.
 */
export type RideRecord = {
  cleared: boolean;
  firstPlace: boolean;
  coins: boolean;
  tarde: boolean;
  golden: boolean;
  bestCoins: number;
  /** Fastest clear, in seconds. */
  bestTimeSec: number | null;
  /** Best race finish (1–6); null on non-race rides. */
  bestRank: number | null;
};

export type EndlessRecord = { bestDistanceM: number; bestCoins: number };

export type SaveData = {
  rides: Partial<Record<LevelId, RideRecord>>;
  endless: EndlessRecord;
  /** [front, back] last picked on Pair Select. */
  selectedPair: [FriendId, FriendId];
  /** Pure Skins: every role plays the same. */
  equalStats: boolean;
  /** Ride in the Golden Car once it's unlocked (a cosmetic preference). */
  goldenCar: boolean;
  /** Debug builds only: every ride open. */
  unlockAll: boolean;
  /** Who the player is (profile); null until chosen. */
  playerId: FriendId | null;
  /** The hub roster this save was played with. */
  rosterMode: RosterMode;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
};

/** What a finished ride changed on its card. */
export type RideRecordUpdate = { firstClear: boolean; newStamps: number; newBestTime: boolean };

type SaveStore = SaveData & {
  /** Stamps a finished ride onto its card (stamps only ever accumulate). */
  recordRide: (result: RideResult) => RideRecordUpdate;
  /** Records an Endless run; returns true on a new best distance. */
  recordEndless: (result: EndlessResult) => boolean;
  setSelectedPair: (pair: [FriendId, FriendId]) => void;
  setEqualStats: (on: boolean) => void;
  setGoldenCar: (on: boolean) => void;
  setUnlockAll: (on: boolean) => void;
  setPlayer: (id: FriendId) => void;
  setRosterMode: (mode: RosterMode) => void;
  /**
   * The hub roster changed: records `mode` and swaps out a profile or picked pair that left the roster.
   * Ride cards don't depend on the roster, so they stay.
   */
  resetForRoster: (mode: RosterMode) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  /** Erases ride cards, Endless bests and Unlock All; keeps the profile, pair, Pure Skins, roster and sound. */
  resetProgress: () => void;
};

export const emptyRide = (): RideRecord => ({
  cleared: false,
  firstPlace: false,
  coins: false,
  tarde: false,
  golden: false,
  bestCoins: 0,
  bestTimeSec: null,
  bestRank: null,
});

export const initialSave: SaveData = {
  rides: {},
  endless: { bestDistanceM: 0, bestCoins: 0 },
  selectedPair: ['kavis', 'bia'],
  equalStats: false,
  goldenCar: true,
  unlockAll: false,
  playerId: null,
  rosterMode: 'classic',
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
};

// ---------------------------------------------------------------------------------------------------------
// Derived progress
// ---------------------------------------------------------------------------------------------------------

/** Stamps on one card (0–4). */
export function rideStamps(record: RideRecord | undefined): number {
  if (!record) return 0;
  return [record.cleared, record.coins, record.tarde, record.golden].filter(Boolean).length;
}

/** Stamps across the whole park (0–84). */
export function stampCount(rides: SaveData['rides']): number {
  return LEVEL_IDS.reduce((sum, id) => sum + rideStamps(rides[id]), 0);
}

export const TOTAL_STAMPS = LEVEL_IDS.length * STAMPS_PER_RIDE;

/** The Golden Coaster Car skin unlocks at 56 of 84 stamps. */
export function goldenCarUnlocked(rides: SaveData['rides']): boolean {
  return stampCount(rides) >= GOLDEN_CAR_STAMPS;
}

export function clearedRideCount(rides: SaveData['rides']): number {
  return LEVEL_IDS.filter((id) => rides[id]?.cleared === true).length;
}

/** Ride 1 is always open; each clear opens the next (or everything with Unlock All). */
export function isRideUnlocked(save: Pick<SaveData, 'rides' | 'unlockAll'>, id: LevelId): boolean {
  const index = LEVEL_IDS.indexOf(id);
  if (index <= 0 || save.unlockAll) return index >= 0;
  return save.rides[LEVEL_IDS[index - 1]]?.cleared === true;
}

// ---------------------------------------------------------------------------------------------------------
// Sanitizing
// ---------------------------------------------------------------------------------------------------------

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function positiveOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function isFriend(value: unknown): value is FriendId {
  return ALL_FRIEND_IDS.includes(value as FriendId);
}

function sanitizeRide(raw: unknown): RideRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const saved = raw as Partial<Record<keyof RideRecord, unknown>>;
  const rank = positiveOrNull(saved.bestRank);
  return {
    cleared: saved.cleared === true,
    firstPlace: saved.firstPlace === true,
    coins: saved.coins === true,
    tarde: saved.tarde === true,
    golden: saved.golden === true,
    bestCoins: count(saved.bestCoins),
    bestTimeSec: positiveOrNull(saved.bestTimeSec),
    bestRank: rank === null ? null : Math.min(RIVAL_COUNT + 1, Math.max(1, Math.round(rank))),
  };
}

function sanitizePair(raw: unknown): [FriendId, FriendId] {
  if (Array.isArray(raw) && isFriend(raw[0]) && isFriend(raw[1]) && raw[0] !== raw[1])
    return [raw[0], raw[1]];
  return [...initialSave.selectedPair];
}

/** Fills every missing or invalid field from the defaults so older or hand-edited saves still load. */
export function mergeSave<T extends SaveData>(persisted: unknown, current: T): T {
  const saved = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<
    Record<keyof SaveData, unknown>
  >;
  const rawRides = (saved.rides && typeof saved.rides === 'object' ? saved.rides : {}) as Record<
    string,
    unknown
  >;
  const rides: SaveData['rides'] = {};
  for (const id of LEVEL_IDS) {
    const record = sanitizeRide(rawRides[id]);
    if (record) rides[id] = record;
  }
  const endless = (saved.endless && typeof saved.endless === 'object' ? saved.endless : {}) as Partial<
    Record<keyof EndlessRecord, unknown>
  >;
  return {
    ...current,
    rides,
    endless: { bestDistanceM: count(endless.bestDistanceM), bestCoins: count(endless.bestCoins) },
    selectedPair: sanitizePair(saved.selectedPair),
    equalStats: saved.equalStats === true,
    goldenCar: saved.goldenCar !== false,
    unlockAll: saved.unlockAll === true,
    playerId: isFriend(saved.playerId) ? saved.playerId : null,
    rosterMode: savedRosterMode(saved.rosterMode),
    muted: saved.muted === true,
    musicVolume: volumePercent(saved.musicVolume),
    effectsVolume: volumePercent(saved.effectsVolume),
  };
}

/** Folds a ride result into its card (pure; used by the store and tests). */
export function applyRideResult(previous: RideRecord | undefined, result: RideResult): RideRecord {
  const was = previous ?? emptyRide();
  const time = result.cleared ? result.timeSec : null;
  return {
    cleared: was.cleared || result.cleared,
    firstPlace: was.firstPlace || result.firstPlace,
    coins: was.coins || result.stamps.coins,
    tarde: was.tarde || result.stamps.tarde,
    golden: was.golden || result.stamps.golden,
    bestCoins: Math.max(was.bestCoins, result.coins),
    bestTimeSec: time === null ? was.bestTimeSec : Math.min(was.bestTimeSec ?? time, time),
    bestRank: result.rank === null ? was.bestRank : Math.min(was.bestRank ?? result.rank, result.rank),
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      recordRide: (result) => {
        const { rides } = get();
        const before = rides[result.levelId];
        const after = applyRideResult(before, result);
        set({ rides: { ...rides, [result.levelId]: after } });
        return {
          firstClear: after.cleared && !before?.cleared,
          newStamps: rideStamps(after) - rideStamps(before),
          newBestTime: after.bestTimeSec !== null && after.bestTimeSec !== (before?.bestTimeSec ?? null),
        };
      },
      recordEndless: (result) => {
        const { endless } = get();
        const record = result.distanceM > endless.bestDistanceM;
        set({
          endless: {
            bestDistanceM: Math.max(endless.bestDistanceM, result.distanceM),
            bestCoins: Math.max(endless.bestCoins, result.coins),
          },
        });
        return record;
      },
      setSelectedPair: (pair) => set({ selectedPair: sanitizePair(pair) }),
      setEqualStats: (equalStats) => set({ equalStats }),
      setGoldenCar: (goldenCar) => set({ goldenCar }),
      setUnlockAll: (unlockAll) => set({ unlockAll }),
      setPlayer: (playerId) => set({ playerId }),
      setRosterMode: (rosterMode) => set({ rosterMode }),
      resetForRoster: (rosterMode) =>
        set((state) => {
          const ids = friendIds(rosterMode);
          const inRoster = (id: FriendId | null) => id !== null && ids.includes(id);
          return {
            rosterMode,
            playerId: inRoster(state.playerId) ? state.playerId : null,
            selectedPair: state.selectedPair.every(inRoster)
              ? state.selectedPair
              : [...initialSave.selectedPair],
          };
        }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      resetProgress: () => set({ rides: {}, endless: { ...initialSave.endless }, unlockAll: false }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        rides,
        endless,
        selectedPair,
        equalStats,
        goldenCar,
        unlockAll,
        playerId,
        rosterMode,
        muted,
        musicVolume,
        effectsVolume,
      }) => ({
        rides,
        endless,
        selectedPair,
        equalStats,
        goldenCar,
        unlockAll,
        playerId,
        rosterMode,
        muted,
        musicVolume,
        effectsVolume,
      }),
      merge: (persisted, current) => mergeSave(persisted, current),
    },
  ),
);
