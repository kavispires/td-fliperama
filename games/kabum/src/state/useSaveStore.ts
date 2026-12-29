import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import type { VolumeChannel } from '@shared/ui/kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ARENA_IDS } from '../engine/arenas';
import { STAGE_COUNT } from '../engine/campaign';
import { ALL_CHARACTER_IDS as CHARACTER_IDS } from '../engine/characters';
import type { ArenaLayoutKind, ArenaTheme, CpuDifficulty, FriendId, GameMode } from '../engine/types';

export const STORAGE_KEY = 'kabum:v1';

/** The Match Setup choices, remembered between visits. `cpuPicks` null = random rival. */
export interface MatchSetup {
  mode: GameMode;
  arena: ArenaTheme;
  /** Boxes Only / Four Rooms once that arena's stage with the layout is cleared. */
  layout: ArenaLayoutKind;
  cpuCount: 1 | 2 | 3;
  cpuPicks: (FriendId | null)[];
  cpuDifficulty: CpuDifficulty;
  trophiesToWin: 1 | 3 | 5;
  roundSeconds: 90 | 120 | 180;
  equalStats: boolean;
}

export interface SaveStats {
  matchesPlayed: number;
  battleWins: number;
  coinRushWins: number;
  bestCoins: Record<ArenaTheme, number>;
  /** Lifetime tallies per friend, from the player's own (non-demo) matches. */
  characters: Partial<Record<FriendId, CharacterTally>>;
}

export interface CharacterTally {
  bombs: number;
  /** Rivals KO'd with your bombs (self-KOs don't count). */
  kills: number;
}

/** Campaign progress; free-play unlocks are derived from it (see `engine/campaign.ts`). */
export interface CampaignSave {
  /** Who the player is (asked on first launch); null until chosen. */
  playerId: FriendId | null;
  /** Who the player last chose to fight as from stage 2 on; null means the starting character. */
  fighter: FriendId | null;
  /** Stages cleared in a row (0–20); the boss is the last. */
  cleared: number;
  /** Arenas started in the Campaign (free play offers them). */
  playedArenas: ArenaTheme[];
  /** Debug builds only: treat everything as unlocked. */
  unlockAll: boolean;
  /** Fixes when each Extended Roster recruit joins; rolled when the player is chosen. */
  recruitSeed: string;
}

export interface SaveData {
  /** The hub roster this save was played with (missing = classic). */
  rosterMode: RosterMode;
  campaign: CampaignSave;
  preferredCharacter: FriendId;
  setup: MatchSetup;
  stats: SaveStats;
  muted: boolean;
  musicVolume: number;
  effectsVolume: number;
}

interface SaveStore extends SaveData {
  /** First launch: "Who are you?". Also makes them the free-play pick. */
  setPlayer: (id: FriendId) => void;
  setFighter: (id: FriendId) => void;
  /** Records a stage win; returns true the first time it is cleared. */
  clearStage: (stage: number) => boolean;
  markArenaPlayed: (arena: ArenaTheme) => void;
  setUnlockAll: (on: boolean) => void;
  setPreferredCharacter: (id: FriendId) => void;
  setSetup: (setup: MatchSetup) => void;
  /** Records a finished match; returns true when a Coin Rush total is the arena's new best. */
  recordMatch: (result: { mode: GameMode; arena: ArenaTheme; won: boolean; coins: number }) => boolean;
  addCharacterTally: (id: FriendId, bombs: number, kills: number) => void;
  toggleMute: () => void;
  setVolume: (channel: VolumeChannel, value: number) => void;
  /** Erases campaign progress, stats, picks and setup; keeps sound settings. */
  resetSave: () => void;
  /** The hub's roster changed: restart the campaign and picks under `mode`; keeps stats, setup and sound. */
  resetForRoster: (mode: RosterMode) => void;
}

export const DEFAULT_SETUP: MatchSetup = {
  mode: 'battle',
  arena: 'courtyard',
  layout: 'classic',
  cpuCount: 3,
  cpuPicks: [null, null, null],
  cpuDifficulty: 'normal',
  trophiesToWin: 3,
  roundSeconds: 120,
  equalStats: false,
};

const emptyBest = (): Record<ArenaTheme, number> =>
  Object.fromEntries(ARENA_IDS.map((id) => [id, 0])) as Record<ArenaTheme, number>;

export const initialCampaign: CampaignSave = {
  playerId: null,
  fighter: null,
  cleared: 0,
  playedArenas: [],
  unlockAll: false,
  recruitSeed: '',
};

export const initialSave: SaveData = {
  rosterMode: 'classic',
  campaign: initialCampaign,
  preferredCharacter: 'kavis',
  setup: DEFAULT_SETUP,
  stats: { matchesPlayed: 0, battleWins: 0, coinRushWins: 0, bestCoins: emptyBest(), characters: {} },
  muted: false,
  musicVolume: 100,
  effectsVolume: 100,
};

function volumePercent(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : 100;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function oneOf<T>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/** Fills every missing or invalid field from the defaults so older or hand-edited saves still load. */
export function sanitizeSetup(raw: unknown): MatchSetup {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<MatchSetup>;
  const picks = Array.isArray(saved.cpuPicks) ? saved.cpuPicks : [];
  return {
    mode: oneOf(saved.mode, ['battle', 'coin_rush'] as const, DEFAULT_SETUP.mode),
    arena: oneOf(saved.arena, ARENA_IDS, DEFAULT_SETUP.arena),
    layout: oneOf(saved.layout, ['classic', 'boxes', 'four_rooms'] as const, DEFAULT_SETUP.layout),
    cpuCount: oneOf(saved.cpuCount, [1, 2, 3] as const, DEFAULT_SETUP.cpuCount),
    cpuPicks: [0, 1, 2].map((index) => oneOf(picks[index], CHARACTER_IDS, null)),
    cpuDifficulty: oneOf(
      saved.cpuDifficulty,
      ['easy', 'normal', 'hard'] as const,
      DEFAULT_SETUP.cpuDifficulty,
    ),
    trophiesToWin: oneOf(saved.trophiesToWin, [1, 3, 5] as const, DEFAULT_SETUP.trophiesToWin),
    roundSeconds: oneOf(saved.roundSeconds, [90, 120, 180] as const, DEFAULT_SETUP.roundSeconds),
    equalStats: saved.equalStats === true,
  };
}

export function sanitizeCampaign(raw: unknown): CampaignSave {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<CampaignSave>;
  const arenas = Array.isArray(saved.playedArenas) ? saved.playedArenas : [];
  return {
    playerId: oneOf(saved.playerId, CHARACTER_IDS, null),
    fighter: oneOf(saved.fighter, CHARACTER_IDS, null),
    cleared: Math.min(count(saved.cleared), STAGE_COUNT),
    playedArenas: ARENA_IDS.filter((id) => arenas.includes(id)),
    unlockAll: saved.unlockAll === true,
    recruitSeed: typeof saved.recruitSeed === 'string' ? saved.recruitSeed : '',
  };
}

export function sanitizeStats(raw: unknown): SaveStats {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveStats>;
  const best = emptyBest();
  for (const id of ARENA_IDS) best[id] = count(saved.bestCoins?.[id]);
  const characters: Partial<Record<FriendId, CharacterTally>> = {};
  const rawCharacters = (
    saved.characters && typeof saved.characters === 'object' ? saved.characters : {}
  ) as Record<string, Partial<CharacterTally> | undefined>;
  for (const id of CHARACTER_IDS) {
    const tally = rawCharacters[id];
    if (tally && typeof tally === 'object')
      characters[id] = { bombs: count(tally.bombs), kills: count(tally.kills) };
  }
  return {
    matchesPlayed: count(saved.matchesPlayed),
    battleWins: count(saved.battleWins),
    coinRushWins: count(saved.coinRushWins),
    bestCoins: best,
    characters,
  };
}

export const useSaveStore = create<SaveStore>()(
  persist(
    (set, get) => ({
      ...initialSave,
      setPlayer: (playerId) =>
        set({
          campaign: {
            ...get().campaign,
            playerId,
            fighter: null,
            recruitSeed:
              get().campaign.recruitSeed ||
              `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          },
          preferredCharacter: playerId,
        }),
      setFighter: (fighter) => set({ campaign: { ...get().campaign, fighter } }),
      clearStage: (stage) => {
        const { campaign } = get();
        if (stage !== campaign.cleared + 1) return false;
        set({ campaign: { ...campaign, cleared: stage } });
        return true;
      },
      markArenaPlayed: (arena) => {
        const { campaign } = get();
        if (campaign.playedArenas.includes(arena)) return;
        const playedArenas = ARENA_IDS.filter((id) => id === arena || campaign.playedArenas.includes(id));
        set({ campaign: { ...campaign, playedArenas } });
      },
      setUnlockAll: (unlockAll) => set({ campaign: { ...get().campaign, unlockAll } }),
      setPreferredCharacter: (preferredCharacter) => set({ preferredCharacter }),
      setSetup: (setup) => set({ setup: sanitizeSetup(setup) }),
      recordMatch: ({ mode, arena, won, coins }) => {
        const { stats } = get();
        const record = mode === 'coin_rush' && coins > stats.bestCoins[arena];
        set({
          stats: {
            matchesPlayed: stats.matchesPlayed + 1,
            battleWins: stats.battleWins + (mode === 'battle' && won ? 1 : 0),
            coinRushWins: stats.coinRushWins + (mode === 'coin_rush' && won ? 1 : 0),
            bestCoins: record ? { ...stats.bestCoins, [arena]: coins } : stats.bestCoins,
            characters: stats.characters,
          },
        });
        return record;
      },
      addCharacterTally: (id, bombs, kills) => {
        if (bombs <= 0 && kills <= 0) return;
        const { stats } = get();
        const was = stats.characters[id] ?? { bombs: 0, kills: 0 };
        set({
          stats: {
            ...stats,
            characters: { ...stats.characters, [id]: { bombs: was.bombs + bombs, kills: was.kills + kills } },
          },
        });
      },
      toggleMute: () => set((state) => ({ muted: !state.muted })),
      setVolume: (channel, value) => set({ [channel]: volumePercent(value) }),
      resetSave: () => {
        const { muted, musicVolume, effectsVolume, rosterMode } = get();
        set({ ...initialSave, muted, musicVolume, effectsVolume, rosterMode });
      },
      resetForRoster: (rosterMode) =>
        set({
          rosterMode,
          campaign: initialCampaign,
          preferredCharacter: initialSave.preferredCharacter,
          setup: { ...get().setup, cpuPicks: [null, null, null] },
        }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        rosterMode,
        campaign,
        preferredCharacter,
        setup,
        stats,
        muted,
        musicVolume,
        effectsVolume,
      }) => ({
        rosterMode,
        campaign,
        preferredCharacter,
        setup,
        stats,
        muted,
        musicVolume,
        effectsVolume,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SaveData>;
        return {
          ...current,
          rosterMode: savedRosterMode(saved.rosterMode),
          campaign: sanitizeCampaign(saved.campaign),
          preferredCharacter: oneOf(saved.preferredCharacter, CHARACTER_IDS, initialSave.preferredCharacter),
          setup: sanitizeSetup(saved.setup),
          stats: sanitizeStats(saved.stats),
          muted: saved.muted === true,
          musicVolume: volumePercent(saved.musicVolume),
          effectsVolume: volumePercent(saved.effectsVolume),
        };
      },
    },
  ),
);
