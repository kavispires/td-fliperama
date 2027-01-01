import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import { banksKills } from './hordeOptions';
import type { CharacterId, GameConfig, GameEvent } from './types';

/**
 * Each friend's lifetime numbers (the Stats screen), credited to the friend who played the run. Campaign
 * stages and Trophy Room hordes count; the Demo and cheat hordes (Mighty, Can't die) never do.
 * `damageTaken` is in quarter hearts; `bestScore` keeps the highest stage score, everything else sums.
 */
export const STAT_GROUPS = {
  combat: ['kills', 'bossKills', 'crits', 'shots', 'shotDowns', 'multiKills'],
  survival: ['damageTaken', 'downs', 'dashes', 'bombs'],
  loot: ['pickups', 'crates', 'cages', 'rescues'],
  progress: ['stagesPlayed', 'stagesCleared', 'ambushes', 'bestScore'],
} as const;

export type StatGroupId = keyof typeof STAT_GROUPS;
export type StatKey = (typeof STAT_GROUPS)[StatGroupId][number];
export type HeroBook = StatBook<CharacterId, StatKey>;

export const STAT_KEYS: readonly StatKey[] = Object.values(STAT_GROUPS).flat();

export const STAT_BESTS: StatBests<StatKey> = { bestScore: 'max' };

/** Kills within half a second that make the multi-kill splash; each streak counts once as it gets there. */
export const MULTI_KILL = 5;

/** Only the player's own runs count: never the Demo or a cheat horde (Mighty, Can't die). */
export function countsForStats(config: Pick<GameConfig, 'hordeOptions'>, demo = false): boolean {
  return !demo && banksKills(config.hordeOptions);
}

/** Counts one engine event for `id`, the friend playing the run. */
export function tallyEvent(run: HeroBook, id: CharacterId, event: GameEvent): void {
  switch (event.type) {
    case 'kill':
      addStat(run, id, 'kills');
      if (event.multi === MULTI_KILL) addStat(run, id, 'multiKills');
      break;
    case 'boss_defeated':
      addStat(run, id, 'bossKills');
      break;
    case 'shot':
      addStat(run, id, 'shots');
      if (event.crit) addStat(run, id, 'crits');
      break;
    case 'shot_down':
      addStat(run, id, 'shotDowns');
      break;
    case 'player_hurt':
      if (event.lost > 0) addStat(run, id, 'damageTaken', event.lost);
      break;
    case 'player_down':
      addStat(run, id, 'downs');
      break;
    case 'dash':
      addStat(run, id, 'dashes');
      break;
    case 'bomb':
      addStat(run, id, 'bombs');
      break;
    case 'pickup':
      addStat(run, id, 'pickups');
      break;
    case 'crate_break':
      addStat(run, id, 'crates');
      break;
    case 'cage_break':
      addStat(run, id, 'cages');
      break;
    case 'rescue':
      addStat(run, id, 'rescues');
      break;
    case 'checkpoint':
      addStat(run, id, 'ambushes');
      break;
    default:
      break;
  }
}

/** A campaign stage started with `id` (Trophy Room hordes aren't stages). */
export function tallyStart(run: HeroBook, id: CharacterId): void {
  addStat(run, id, 'stagesPlayed');
}

/** `id` cleared a campaign stage scoring `score`. */
export function tallyClear(run: HeroBook, id: CharacterId, score: number): void {
  addStat(run, id, 'stagesCleared');
  recordStat(run, id, 'bestScore', score, 'max');
}
