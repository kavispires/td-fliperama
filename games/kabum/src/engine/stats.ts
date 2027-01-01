import { addStat, type StatBook } from '@shared/stats';
import type { BomberId, FriendId, GameEvent } from './types';

/** Every lifetime number kept per friend (the Stats screen), all counts. */
export const STAT_KEYS = [
  'bombsPlaced',
  'chains',
  'rivalKOs',
  'selfKOs',
  'blocksDestroyed',
  'powerUps',
  'curses',
  'kicks',
  'throws',
  'punches',
  'lineBombs',
  'remotes',
  'coinsCollected',
  'coinsDropped',
  'respawns',
  'matches',
  'wins',
  'roundsWon',
  'timesKOd',
  'bossHits',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

/** Lifetime (or one match's) numbers per friend. */
export type FriendStats = StatBook<FriendId, StatKey>;

export type StatGroupId = 'booms' | 'loadout' | 'coins' | 'progress';

/** The Stats screen's tabs and their columns, in order. */
export const STAT_GROUPS: Record<StatGroupId, readonly StatKey[]> = {
  booms: ['bombsPlaced', 'chains', 'rivalKOs', 'selfKOs', 'blocksDestroyed'],
  loadout: ['powerUps', 'curses', 'kicks', 'throws', 'punches', 'lineBombs', 'remotes'],
  coins: ['coinsCollected', 'coinsDropped', 'respawns'],
  progress: ['matches', 'wins', 'roundsWon', 'timesKOd', 'bossHits'],
};

/** The human's bomber: every stat is P1's (CPUs are never credited). */
const ME: BomberId = 'p1';

/** Counts one engine event for `id`, the friend P1 is playing. Events about other bombers are ignored. */
export function tallyEvent(run: FriendStats, id: FriendId, event: GameEvent): void {
  const add = (key: StatKey, amount = 1) => {
    if (amount > 0) addStat(run, id, key, amount);
  };
  switch (event.type) {
    case 'bomb_placed':
      if (event.ownerId === ME) add('bombsPlaced');
      break;
    case 'bomb_exploded':
      if (event.chained && event.creditId === ME) add('chains');
      break;
    case 'bomber_ko':
      if (event.bomberId === ME) {
        add('timesKOd');
        if (event.byId === ME) add('selfKOs');
      } else if (event.byId === ME) add('rivalKOs');
      break;
    case 'block_destroyed':
      if (event.byId === ME) add('blocksDestroyed');
      break;
    case 'powerup_collected':
      if (event.bomberId === ME) add('powerUps');
      break;
    case 'curse_applied':
      if (event.bomberId === ME) add('curses');
      break;
    case 'curse_transferred':
      if (event.toId === ME) add('curses');
      break;
    case 'bomb_kicked':
      if (event.bomberId === ME) add('kicks');
      break;
    case 'bomb_thrown':
      if (event.bomberId === ME) add('throws');
      break;
    case 'bomb_punched':
      if (event.bomberId === ME) add('punches');
      break;
    case 'line_bomb':
      if (event.bomberId === ME) add('lineBombs');
      break;
    case 'remote_detonate':
      if (event.bomberId === ME) add('remotes');
      break;
    case 'coin_collected':
      if (event.bomberId === ME) add('coinsCollected', event.value);
      break;
    case 'coins_dropped':
      if (event.bomberId === ME) add('coinsDropped', event.amount);
      break;
    case 'respawn':
      if (event.bomberId === ME) add('respawns');
      break;
    case 'round_end':
      if (event.winnerId === ME) add('roundsWon');
      break;
    case 'match_end':
      add('matches');
      if (event.winnerId === ME) add('wins');
      break;
    case 'boss_hit':
      if (event.bomberId !== ME && event.byId === ME) add('bossHits');
      break;
  }
}

export function tallyEvents(run: FriendStats, id: FriendId, events: readonly GameEvent[]): FriendStats {
  for (const event of events) tallyEvent(run, id, event);
  return run;
}
