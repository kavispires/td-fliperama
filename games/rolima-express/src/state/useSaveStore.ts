import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ALL_FRIEND_IDS, friendIds, roleOf, SECRET_RIDER } from '../engine/characters';
import { GOLDEN_CAR_STAMPS, RIVAL_COUNT, STAMPS_PER_RIDE } from '../engine/constants';
import { LEVEL_IDS } from '../engine/levels';
import { seedFromString } from '../engine/prng';
import { emptyStats, mergeStats, type RunStats, STAT_KEYS } from '../engine/stats';
import type { EndlessResult, FriendId, LevelId, RideResult, RiderId } from '../engine/types';
import { boxSlots, pickPartner } from '../engine/unlocks';

export const STORAGE_KEY = 'rolima-express:v1';
/** Persist version: 2 added the tutorial and character unlocks, 3 per-friend lifetime stats. */
export const SAVE_VERSION = 3;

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
  /** [front, back] last picked on Pair Select (Kafladidristemarmaris only once unlocked). */
  selectedPair: [RiderId, RiderId];
  /** Pure Skins: every role plays the same. */
  equalStats: boolean;
  /** Show the run's distance in meters in the bottom-left HUD corner (for describing level fixes). */
  showMeters: boolean;
  /** Ride in the Golden Car once it's unlocked (a cosmetic preference). */
  goldenCar: boolean;
  /** Debug builds only: every ride open. */
  unlockAll: boolean;
  /** Who the player is (profile); null until chosen. */
  playerId: FriendId | null;
  /** The solo tutorial ride was cleared (Ride 1 and Endless open). */
  tutorialDone: boolean;
  /** The partner who joined after the tutorial (a different role from the player's). */
  partnerId: FriendId | null;
  /** Friends freed from mystery boxes (besides the player and partner). */
  unlocked: FriendId[];
  /** Seeds which ride hides which friend (set with the profile; see `boxSlots`). */
  unlockSeed: number;
  /** The hub roster this save was played with. */
  rosterMode: RosterMode;
  /** Lifetime numbers per friend (the Stats screen). */
  stats: RunStats;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
};

/**
 * What a finished ride changed on its card. `newFriend` is who just joined the crew: the tutorial's partner
 * or the ride's mystery-box friend.
 */
export type RideRecordUpdate = {
  firstClear: boolean;
  newStamps: number;
  newBestTime: boolean;
  newFriend: FriendId | null;
};

type SaveStore = SaveData & {
  /**
   * Stamps a finished ride onto its card (stamps only ever accumulate) and frees its box friend on a clear.
   * A cleared tutorial completes the tutorial instead (no card, no stamps).
   */
  recordRide: (result: RideResult) => RideRecordUpdate;
  /** Marks the tutorial done and brings in the partner; returns the partner (null if already set). */
  completeTutorial: () => FriendId | null;
  /** Records an Endless run; returns true on a new best distance. */
  recordEndless: (result: EndlessResult) => boolean;
  /** Adds one run's per-friend stats to the lifetime totals. */
  recordStats: (run: RunStats) => void;
  setSelectedPair: (pair: [RiderId, RiderId]) => void;
  setEqualStats: (on: boolean) => void;
  setShowMeters: (on: boolean) => void;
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
  /**
   * Erases ride cards, Endless bests, stats, Unlock All, the tutorial, the profile and every unlocked friend (a
   * new box shuffle); keeps Pure Skins, the Golden Car pick, roster and sound.
   */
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
  showMeters: false,
  goldenCar: true,
  unlockAll: false,
  playerId: null,
  tutorialDone: false,
  partnerId: null,
  unlocked: [],
  unlockSeed: 0,
  rosterMode: 'classic',
  stats: {},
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

/**
 * The tutorial is always open; Ride 1 opens once it's cleared and each clear opens the next (everything with
 * Unlock All).
 */
export function isRideUnlocked(
  save: Pick<SaveData, 'rides' | 'unlockAll' | 'tutorialDone'>,
  id: LevelId,
): boolean {
  if (id === 'tutorial') return true;
  const index = LEVEL_IDS.indexOf(id);
  if (save.unlockAll) return index >= 0;
  if (index === 0) return save.tutorialDone;
  if (index < 0) return false;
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

function amount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function sanitizeStats(raw: unknown): RunStats {
  const stats: RunStats = {};
  if (!raw || typeof raw !== 'object') return stats;
  for (const [id, value] of Object.entries(raw)) {
    if (!isRider(id) || !value || typeof value !== 'object') continue;
    const saved = value as Record<string, unknown>;
    const rider = emptyStats();
    for (const key of STAT_KEYS) rider[key] = amount(saved[key]);
    stats[id] = rider;
  }
  return stats;
}

function isFriend(value: unknown): value is FriendId {
  return ALL_FRIEND_IDS.includes(value as FriendId);
}

function isRider(value: unknown): value is RiderId {
  return value === SECRET_RIDER || isFriend(value);
}

function freshSeed(player: FriendId | null): number {
  return seedFromString(`${player ?? ''}-${Date.now()}-${Math.random()}`) || 1;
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

function sanitizePair(raw: unknown): [RiderId, RiderId] {
  if (Array.isArray(raw) && isRider(raw[0]) && isRider(raw[1]) && raw[0] !== raw[1]) return [raw[0], raw[1]];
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
    showMeters: saved.showMeters === true,
    goldenCar: saved.goldenCar !== false,
    unlockAll: saved.unlockAll === true,
    playerId: isFriend(saved.playerId) ? saved.playerId : null,
    tutorialDone: saved.tutorialDone === true,
    partnerId: isFriend(saved.partnerId) ? saved.partnerId : null,
    unlocked: Array.isArray(saved.unlocked) ? [...new Set(saved.unlocked.filter(isFriend))] : [],
    unlockSeed: count(saved.unlockSeed),
    rosterMode: savedRosterMode(saved.rosterMode),
    stats: sanitizeStats(saved.stats),
    muted: saved.muted === true,
    musicVolume: volumePercent(saved.musicVolume),
    effectsVolume: volumePercent(saved.effectsVolume),
  };
}

/**
 * Upgrades an older save. Version 1 (before unlocks): the tutorial counts as done if any ride was cleared; the partner
 * is the saved pair's second friend when its role differs from the player's (else a random different-role
 * friend); the box friends of rides already cleared join right away. `seed` stands in for a fresh shuffle.
 * Version 2 (before stats): stats start at zero.
 */
export function migrateSave(persisted: unknown, version: number, seed = freshSeed(null)): unknown {
  if (version >= SAVE_VERSION || !persisted || typeof persisted !== 'object') return persisted;
  const saved = persisted as Record<string, unknown>;
  const unlocks = version < 2 ? migrateUnlocks(saved, seed) : saved;
  return { ...unlocks, stats: {} };
}

function migrateUnlocks(saved: Record<string, unknown>, seed: number): Record<string, unknown> {
  const rides = (saved.rides && typeof saved.rides === 'object' ? saved.rides : {}) as Record<
    string,
    unknown
  >;
  const cleared = LEVEL_IDS.filter(
    (id) => (rides[id] as { cleared?: unknown } | undefined)?.cleared === true,
  );
  const player = isFriend(saved.playerId) ? saved.playerId : null;
  const roster = friendIds(savedRosterMode(saved.rosterMode));
  const second = Array.isArray(saved.selectedPair) ? saved.selectedPair[1] : null;
  let partner: FriendId | null = null;
  if (player) {
    partner =
      isFriend(second) && second !== player && roster.includes(second) && roleOf(second) !== roleOf(player)
        ? second
        : pickPartner(player, roster, seed);
  }
  const slots = boxSlots(roster, seed, player, partner);
  const unlocked = cleared.map((id) => slots[id]).filter((id): id is FriendId => id !== undefined);
  return {
    ...saved,
    tutorialDone: cleared.length > 0,
    partnerId: cleared.length > 0 ? partner : null,
    unlocked,
    unlockSeed: seed,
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
        if (result.levelId === 'tutorial') {
          const firstClear = result.cleared && !get().tutorialDone;
          const newFriend = result.cleared ? get().completeTutorial() : null;
          return { firstClear, newStamps: 0, newBestTime: false, newFriend };
        }
        const { rides, unlocked } = get();
        const before = rides[result.levelId];
        const after = applyRideResult(before, result);
        const found = result.cleared ? result.foundFriend : null;
        const newFriend = found && !unlocked.includes(found) ? found : null;
        set({
          rides: { ...rides, [result.levelId]: after },
          ...(newFriend ? { unlocked: [...unlocked, newFriend] } : {}),
        });
        return {
          firstClear: after.cleared && !before?.cleared,
          newStamps: rideStamps(after) - rideStamps(before),
          newBestTime: after.bestTimeSec !== null && after.bestTimeSec !== (before?.bestTimeSec ?? null),
          newFriend,
        };
      },
      completeTutorial: () => {
        const state = get();
        const roster = friendIds(state.rosterMode);
        const seed = state.unlockSeed || freshSeed(state.playerId);
        const partner =
          state.partnerId ?? (state.playerId ? pickPartner(state.playerId, roster, seed) : null);
        set({
          tutorialDone: true,
          partnerId: partner,
          unlockSeed: seed,
          ...(partner && state.playerId ? { selectedPair: [state.playerId, partner] } : {}),
        });
        return state.partnerId ? null : partner;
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
      recordStats: (run) => set((state) => ({ stats: mergeStats(state.stats, run) })),
      setSelectedPair: (pair) => set({ selectedPair: sanitizePair(pair) }),
      setEqualStats: (equalStats) => set({ equalStats }),
      setShowMeters: (showMeters) => set({ showMeters }),
      setGoldenCar: (goldenCar) => set({ goldenCar }),
      setUnlockAll: (unlockAll) => set({ unlockAll }),
      setPlayer: (playerId) =>
        set((state) => {
          const roster = friendIds(state.rosterMode);
          const seed = state.unlockSeed || freshSeed(playerId);
          const partnerOk =
            state.partnerId !== null &&
            roster.includes(state.partnerId) &&
            roleOf(state.partnerId) !== roleOf(playerId);
          const partnerId = partnerOk
            ? state.partnerId
            : state.tutorialDone
              ? pickPartner(playerId, roster, seed)
              : null;
          return { playerId, unlockSeed: seed, partnerId };
        }),
      setRosterMode: (rosterMode) => set({ rosterMode }),
      resetForRoster: (rosterMode) =>
        set((state) => {
          const ids = friendIds(rosterMode);
          const inRoster = (id: FriendId | null) => id !== null && ids.includes(id);
          const inPair = (id: RiderId) => id === SECRET_RIDER || inRoster(id);
          return {
            rosterMode,
            playerId: inRoster(state.playerId) ? state.playerId : null,
            partnerId: inRoster(state.partnerId) ? state.partnerId : null,
            selectedPair: state.selectedPair.every(inPair)
              ? state.selectedPair
              : [...initialSave.selectedPair],
          };
        }),
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      resetProgress: () => {
        const { rosterMode, equalStats, showMeters, goldenCar, muted, musicVolume, effectsVolume } = get();
        set({
          ...initialSave,
          endless: { ...initialSave.endless },
          unlockSeed: freshSeed(null),
          rosterMode,
          equalStats,
          showMeters,
          goldenCar,
          muted,
          musicVolume,
          effectsVolume,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: SAVE_VERSION,
      migrate: (persisted, version) => migrateSave(persisted, version) as SaveStore,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        rides,
        endless,
        selectedPair,
        equalStats,
        showMeters,
        goldenCar,
        unlockAll,
        playerId,
        tutorialDone,
        partnerId,
        unlocked,
        unlockSeed,
        rosterMode,
        stats,
        muted,
        musicVolume,
        effectsVolume,
      }) => ({
        rides,
        endless,
        selectedPair,
        equalStats,
        showMeters,
        goldenCar,
        unlockAll,
        playerId,
        tutorialDone,
        partnerId,
        unlocked,
        unlockSeed,
        rosterMode,
        stats,
        muted,
        musicVolume,
        effectsVolume,
      }),
      merge: (persisted, current) => mergeSave(persisted, current),
    },
  ),
);
