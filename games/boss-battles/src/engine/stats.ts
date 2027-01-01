import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import { FINAL_BOSS_ID } from './characters';
import type { BattleConfig, CharacterId, GameEvent } from './types';

/**
 * One hero's lifetime numbers (the Stats screen). Only the player's hero is credited, never the boss or the
 * Demo's autopilot. `fastestWinMs` is a record (lowest wins); everything else sums.
 */
export const STAT_GROUPS = {
  combat: ['bossDamage', 'stomps', 'crits', 'shots', 'clinks'],
  survival: ['damageTaken', 'kos', 'noHitWins'],
  items: ['powerUps', 'bonusPoints', 'starSmashes', 'blocksPopped'],
  progress: ['battles', 'bossDefeats', 'finalBossWins', 'fastestWinMs'],
} as const;

export type StatGroupId = keyof typeof STAT_GROUPS;
export type StatKey = (typeof STAT_GROUPS)[StatGroupId][number];
export type HeroStatBook = StatBook<CharacterId, StatKey>;

export const STAT_KEYS: readonly StatKey[] = Object.values(STAT_GROUPS).flat();
export const STAT_BESTS: StatBests<StatKey> = { fastestWinMs: 'min' };

/** Counts one drained engine event for `heroId`, the hero the player is fighting with. */
export function tallyEvent(run: HeroStatBook, heroId: CharacterId, event: GameEvent): void {
  const add = (key: StatKey, amount = 1) => addStat(run, heroId, key, amount);
  switch (event.type) {
    case 'fight':
      add('battles');
      break;
    case 'boss_hit':
      add('bossDamage', event.damage);
      break;
    case 'stomp':
      add('stomps');
      break;
    case 'crit':
      add('crits');
      break;
    case 'shot':
      add('shots');
      break;
    case 'clink':
      add('clinks');
      break;
    case 'player_hurt':
      add('damageTaken');
      break;
    case 'ko':
      add('kos');
      break;
    case 'power_up':
      add('powerUps');
      break;
    case 'bonus':
      add('bonusPoints', event.points);
      break;
    case 'star_smash':
      add('starSmashes');
      break;
    case 'block_pop':
      add('blocksPopped');
      break;
    case 'victory':
      add('bossDefeats');
      if (event.noHit) add('noHitWins');
      break;
    default:
      break;
  }
}

/**
 * Run-end extras for a win: a castle win, and the fastest win (`time` = fight clock in seconds). A Phase 4
 * checkpoint retry skips most of the fight, so it doesn't set a fastest time.
 */
export function tallyWin(run: HeroStatBook, config: BattleConfig, time: number): void {
  if (config.bossId === FINAL_BOSS_ID) addStat(run, config.heroId, 'finalBossWins');
  if (config.startPhase !== 4 && time > 0)
    recordStat(run, config.heroId, 'fastestWinMs', Math.round(time * 1000), 'min');
}
