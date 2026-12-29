/**
 * Campaign data and unlock rules: 20 stages that introduce power-ups, friends and arenas one at a time,
 * ending with the boss. Pure functions so the menus, the save store and tests share one source of truth.
 */
import type { RosterMode } from '@shared/rosterMode';
import { ARENA_IDS } from './arenas';
import { rosterIds } from './characters';
import { CURSE_TYPES, POWERUP_TYPES } from './powerups';
import { seedFrom, shuffle } from './prng';
import type {
  ArenaLayoutKind,
  ArenaTheme,
  CharacterId,
  CpuDifficulty,
  CurseType,
  FriendId,
  GameMode,
  MatchConfig,
  PowerUpType,
} from './types';

export interface StageDef {
  /** 1-based stage number. */
  id: number;
  arena: ArenaTheme;
  layout: ArenaLayoutKind;
  mode: GameMode;
  /** Number of CPU rivals (the boss counts as one). */
  rivals: 1 | 2 | 3;
  difficulty: CpuDifficulty;
  /** Power-ups that start dropping from this stage on. */
  newPowerUps: readonly PowerUpType[];
  /** Skull curses unlocked here: the gentle three first, then all of them. */
  newCurses: 'gentle' | 'all' | null;
  boss: boolean;
}

const stage = (
  id: number,
  arena: ArenaTheme,
  layout: ArenaLayoutKind,
  mode: GameMode,
  rivals: 1 | 2 | 3,
  difficulty: CpuDifficulty,
  newPowerUps: readonly PowerUpType[] = [],
  newCurses: StageDef['newCurses'] = null,
): StageDef => ({ id, arena, layout, mode, rivals, difficulty, newPowerUps, newCurses, boss: false });

export const STAGES: readonly StageDef[] = [
  stage(1, 'courtyard', 'classic', 'battle', 1, 'easy', ['bomb_up', 'fire_up', 'speed_up']),
  stage(2, 'factory', 'classic', 'battle', 1, 'easy', ['full_fire', 'heart_armor']),
  stage(3, 'frost', 'classic', 'coin_rush', 1, 'easy', ['bomb_kick', 'slow_down']),
  stage(4, 'courtyard', 'boxes', 'battle', 1, 'easy', ['pierce_bomb']),
  stage(5, 'swamp', 'classic', 'battle', 2, 'easy', ['power_glove', 'bomb_pass']),
  stage(6, 'factory', 'classic', 'coin_rush', 2, 'normal', ['boxing_glove']),
  stage(7, 'courtyard', 'four_rooms', 'battle', 2, 'normal', ['wall_pass']),
  stage(8, 'castle', 'classic', 'battle', 2, 'normal', ['remote_control']),
  stage(9, 'frost', 'boxes', 'coin_rush', 2, 'normal', ['skull_curse'], 'gentle'),
  stage(10, 'swamp', 'four_rooms', 'battle', 2, 'normal', ['line_bomb']),
  stage(11, 'cave', 'classic', 'battle', 2, 'normal', ['invincible_vest']),
  stage(12, 'factory', 'boxes', 'battle', 3, 'normal', [], 'all'),
  stage(13, 'temple', 'classic', 'battle', 2, 'normal'),
  stage(14, 'castle', 'four_rooms', 'coin_rush', 3, 'hard'),
  stage(15, 'volcano', 'classic', 'battle', 3, 'hard'),
  stage(16, 'cave', 'four_rooms', 'battle', 3, 'hard'),
  stage(17, 'swamp', 'boxes', 'coin_rush', 3, 'hard'),
  stage(18, 'volcano', 'four_rooms', 'battle', 3, 'hard'),
  stage(19, 'temple', 'boxes', 'battle', 3, 'hard'),
  { ...stage(20, 'temple', 'classic', 'battle', 1, 'hard'), boss: true },
];

export const STAGE_COUNT = STAGES.length;
export const BOSS_STAGE = STAGE_COUNT;
export const BATTLE_UNLOCK_STAGE = 2;
export const COIN_RUSH_UNLOCK_STAGE = 3;
export const GENTLE_CURSES: readonly CurseType[] = ['snail', 'mini_blast', 'no_bomb'];

export function stageDef(id: number): StageDef {
  const def = STAGES[Math.min(Math.max(id, 1), STAGE_COUNT) - 1];
  return def;
}

/**
 * Who a campaign recruits from. Classic: the 8 other friends join on stages 1–8 in a fixed order. Extended:
 * the 11 others join in a shuffled order on stage 1 plus 10 random stages among 2–19, fixed by `seed`.
 */
export interface CampaignRoster {
  mode: RosterMode;
  seed: string;
}

export const CLASSIC_ROSTER: CampaignRoster = { mode: 'classic', seed: '' };

/** The friends other than the player, in the order the campaign introduces them. */
export function rivalOrder(player: FriendId, roster: CampaignRoster = CLASSIC_ROSTER): FriendId[] {
  const others = rosterIds(roster.mode).filter((id) => id !== player);
  if (roster.mode === 'classic') return others;
  return shuffle({ rngState: seedFrom(`${roster.seed}:order`) }, others);
}

/** The stage number each friend in `rivalOrder` joins on, ascending. */
export function newcomerStages(player: FriendId, roster: CampaignRoster = CLASSIC_ROSTER): number[] {
  const count = rivalOrder(player, roster).length;
  if (roster.mode === 'classic') return Array.from({ length: count }, (_, i) => i + 1);
  const regular = STAGES.filter((s) => !s.boss && s.id > 1).map((s) => s.id);
  const picks = shuffle({ rngState: seedFrom(`${roster.seed}:stages`) }, regular).slice(0, count - 1);
  return [1, ...picks.sort((x, y) => x - y)];
}

/** Friends recruited after clearing `cleared` stages. */
export function recruitedFriends(
  player: FriendId,
  cleared: number,
  roster: CampaignRoster = CLASSIC_ROSTER,
): FriendId[] {
  const stages = newcomerStages(player, roster);
  return rivalOrder(player, roster).filter((_, i) => stages[i] <= cleared);
}

/** The friend a stage introduces, or null. */
export function stageNewcomer(
  id: number,
  player: FriendId,
  roster: CampaignRoster = CLASSIC_ROSTER,
): FriendId | null {
  const index = newcomerStages(player, roster).indexOf(id);
  return index < 0 ? null : rivalOrder(player, roster)[index];
}

/**
 * A stage's rivals: the newcomer first plus friends already met; stages without a newcomer draw from the
 * crew met so far (topped up with upcoming friends if it is too small); the last stage is the boss.
 */
export function stageRivals(
  id: number,
  player: FriendId,
  seed: string | number,
  roster: CampaignRoster = CLASSIC_ROSTER,
): CharacterId[] {
  const def = stageDef(id);
  if (def.boss) return ['kafladidristemarmaris'];
  const order = rivalOrder(player, roster);
  const holder = { rngState: seedFrom(`${seed}:${id}`) };
  const newcomer = stageNewcomer(id, player, roster);
  const met = recruitedFriends(player, id - 1, roster);
  if (newcomer) {
    return [newcomer, ...shuffle(holder, met).slice(0, def.rivals - 1)];
  }
  const pool = shuffle(holder, met);
  const upcoming = order.filter((f) => !met.includes(f));
  return [...pool, ...upcoming].slice(0, def.rivals);
}

/** Every power-up introduced up to and including stage `id` (0 = none). */
export function powerUpPool(id: number): PowerUpType[] {
  const introduced = new Set(STAGES.filter((s) => s.id <= id).flatMap((s) => s.newPowerUps));
  return POWERUP_TYPES.filter((t) => introduced.has(t));
}

/** Curses a Skull can inflict by stage `id`. */
export function cursePool(id: number): CurseType[] {
  const levels = STAGES.filter((s) => s.id <= id).map((s) => s.newCurses);
  if (levels.includes('all')) return [...CURSE_TYPES];
  if (levels.includes('gentle')) return [...GENTLE_CURSES];
  return [];
}

/** First stage in which an arena (any layout) appears; its gimmick gets an intro line there. */
export function firstArenaStage(arena: ArenaTheme): number {
  return STAGES.find((s) => s.arena === arena && !s.boss)?.id ?? 0;
}

/** Who the player may fight as: their starting character, plus every friend recruited so far. */
export function campaignFighters(
  player: FriendId,
  cleared: number,
  roster: CampaignRoster = CLASSIC_ROSTER,
): FriendId[] {
  return [player, ...recruitedFriends(player, cleared, roster)];
}

/**
 * Builds the engine config for a stage. Stage 1 is always the starting character, normalized (baseline
 * stats, no perk); later stages use `fighter` with their real stats. A fighter who would have been one of
 * the stage's rivals swaps places with the starting character.
 */
export function stageConfig(
  id: number,
  player: FriendId,
  seed: string | number,
  fighter: FriendId = player,
  roster: CampaignRoster = CLASSIC_ROSTER,
): MatchConfig {
  const def = stageDef(id);
  const me = id === 1 ? player : fighter;
  const rivals = stageRivals(id, player, seed, roster).map((rival) => (rival === me ? player : rival));
  return {
    mode: def.mode,
    arena: def.arena,
    characters: [me, ...rivals],
    cpuDifficulty: def.difficulty,
    trophiesToWin: 1,
    roundSeconds: def.mode === 'coin_rush' ? 90 : def.boss ? 180 : 120,
    equalStats: false,
    normalizedIds: id === 1 ? ['p1'] : [],
    powerUpPool: powerUpPool(id),
    cursePool: cursePool(id),
    layout: def.layout,
    boss: def.boss,
    campaignStage: id,
    seed,
  };
}

export type StageStatus = 'cleared' | 'next' | 'locked';

export function stageStatus(id: number, cleared: number, unlockAll = false): StageStatus {
  if (id <= cleared) return 'cleared';
  if (id === cleared + 1 || unlockAll) return 'next';
  return 'locked';
}

/** What free play offers. */
export interface Unlocks {
  characters: FriendId[];
  modes: GameMode[];
  arenas: ArenaTheme[];
  /** Arenas whose Boxes Only layout can be picked. */
  boxesArenas: ArenaTheme[];
  /** Arenas whose Four Rooms layout can be picked. */
  fourRoomsArenas: ArenaTheme[];
  powerUps: PowerUpType[];
  curses: CurseType[];
  hard: boolean;
  equalStats: boolean;
  complete: boolean;
}

/**
 * Free-play unlocks for a player who has cleared `cleared` stages in a row and started a stage in each of
 * `playedArenas`. Beating the boss (or the debug unlock-all) opens everything.
 */
export function campaignUnlocks(
  player: FriendId,
  cleared: number,
  playedArenas: readonly ArenaTheme[],
  unlockAll = false,
  roster: CampaignRoster = CLASSIC_ROSTER,
): Unlocks {
  const ids = rosterIds(roster.mode);
  if (unlockAll || cleared >= STAGE_COUNT) {
    return {
      characters: [...ids],
      modes: ['battle', 'coin_rush'],
      arenas: [...ARENA_IDS],
      boxesArenas: [...ARENA_IDS],
      fourRoomsArenas: [...ARENA_IDS],
      powerUps: [...POWERUP_TYPES],
      curses: [...CURSE_TYPES],
      hard: true,
      equalStats: true,
      complete: true,
    };
  }
  const recruited = new Set<FriendId>([player, ...recruitedFriends(player, cleared, roster)]);
  const modes: GameMode[] = [];
  if (cleared >= BATTLE_UNLOCK_STAGE) modes.push('battle');
  if (cleared >= COIN_RUSH_UNLOCK_STAGE) modes.push('coin_rush');
  const played = new Set<ArenaTheme>(['courtyard', ...playedArenas]);
  const layoutArenas = (layout: ArenaLayoutKind) => {
    const won = new Set(STAGES.filter((s) => s.id <= cleared && s.layout === layout).map((s) => s.arena));
    return ARENA_IDS.filter((id) => won.has(id));
  };
  return {
    characters: ids.filter((id) => recruited.has(id)),
    modes,
    arenas: ARENA_IDS.filter((id) => played.has(id)),
    boxesArenas: layoutArenas('boxes'),
    fourRoomsArenas: layoutArenas('four_rooms'),
    powerUps: powerUpPool(cleared),
    curses: cursePool(cleared),
    hard: false,
    equalStats: false,
    complete: false,
  };
}

/** The layouts free play offers for `arena`: Classic, plus each one whose Campaign stage was cleared there. */
export function arenaLayouts(unlocks: Unlocks, arena: ArenaTheme): ArenaLayoutKind[] {
  const layouts: ArenaLayoutKind[] = ['classic'];
  if (unlocks.boxesArenas.includes(arena)) layouts.push('boxes');
  if (unlocks.fourRoomsArenas.includes(arena)) layouts.push('four_rooms');
  return layouts;
}

/** What a result screen announces: everything in `after` that wasn't in `before`. */
export interface NewUnlocks {
  characters: FriendId[];
  modes: GameMode[];
  arenas: ArenaTheme[];
  boxesArenas: ArenaTheme[];
  fourRoomsArenas: ArenaTheme[];
  complete: boolean;
}

export function newUnlocks(before: Unlocks, after: Unlocks): NewUnlocks {
  const fresh = <T>(a: readonly T[], b: readonly T[]) => b.filter((x) => !a.includes(x));
  return {
    characters: fresh(before.characters, after.characters),
    modes: fresh(before.modes, after.modes),
    arenas: after.modes.length ? fresh(before.modes.length ? before.arenas : [], after.arenas) : [],
    boxesArenas: fresh(before.boxesArenas, after.boxesArenas),
    fourRoomsArenas: fresh(before.fourRoomsArenas, after.fourRoomsArenas),
    complete: after.complete && !before.complete,
  };
}
