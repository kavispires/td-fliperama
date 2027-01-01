import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import type { GirlId } from './girls';
import type { GameEvent, GameMode } from './types';

/** Every lifetime number one girl keeps on the Stats screen. Everything sums except `bestPanicLevel`. */
export const STAT_KEYS = [
  'popped',
  'hexagons',
  'stars',
  'armorBroken',
  'shots',
  'pickups',
  'freezes',
  'dynamiteWaves',
  'hitsTaken',
  'shieldsBroken',
  'livesEarned',
  'stagesCleared',
  'tourWins',
  'gamesOver',
  'bestPanicLevel',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

/** Stats per girl; girls without any numbers are absent. */
export type GirlStats = StatBook<GirlId, StatKey>;

export const STAT_BESTS: StatBests<StatKey> = { bestPanicLevel: 'max' };

/** The Stats screen's tabs. */
export const STAT_GROUPS = {
  popping: ['popped', 'hexagons', 'stars', 'armorBroken'],
  gear: ['shots', 'pickups', 'freezes', 'dynamiteWaves'],
  survival: ['hitsTaken', 'shieldsBroken', 'livesEarned'],
  progress: ['stagesCleared', 'tourWins', 'gamesOver', 'bestPanicLevel'],
} as const satisfies Record<string, readonly StatKey[]>;

export type StatGroupId = keyof typeof STAT_GROUPS;

/** Counts one engine event for `girl`, the one the player is playing. */
export function tallyEvent(run: GirlStats, girl: GirlId, event: GameEvent): void {
  switch (event.type) {
    case 'pop':
      addStat(run, girl, 'popped');
      if (event.kind === 'hexagon') addStat(run, girl, 'hexagons');
      break;
    case 'star':
      addStat(run, girl, 'stars');
      break;
    case 'armor_break':
      addStat(run, girl, 'armorBroken');
      break;
    case 'fire':
      addStat(run, girl, 'shots');
      break;
    case 'pickup':
      addStat(run, girl, 'pickups');
      break;
    case 'freeze':
      addStat(run, girl, 'freezes');
      break;
    case 'dynamite_wave':
      addStat(run, girl, 'dynamiteWaves');
      break;
    case 'player_hit':
      addStat(run, girl, 'hitsTaken');
      break;
    case 'shield_break':
      addStat(run, girl, 'shieldsBroken');
      break;
    case 'life_up':
      addStat(run, girl, 'livesEarned');
      break;
    case 'stage_clear':
      addStat(run, girl, 'stagesCleared');
      break;
    case 'victory':
      addStat(run, girl, 'tourWins');
      break;
    case 'game_over':
      addStat(run, girl, 'gamesOver');
      break;
    case 'level_up':
      recordStat(run, girl, 'bestPanicLevel', event.level);
      break;
  }
}

/**
 * Counts a batch of drained events for the player's girl. Demo runs (the autopilot at the controls) never count.
 */
export function tallyEvents(run: GirlStats, girl: GirlId, events: readonly GameEvent[], demo: boolean): void {
  if (demo) return;
  for (const event of events) tallyEvent(run, girl, event);
}

/** A run ended: a Panic run keeps the level it reached as the girl's record. */
export function tallyRunEnd(run: GirlStats, girl: GirlId, mode: GameMode, panicLevel: number): void {
  if (mode === 'panic') recordStat(run, girl, 'bestPanicLevel', panicLevel);
}
