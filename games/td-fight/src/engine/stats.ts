import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import type { FighterId, GameEvent, GameMode } from './types';

/**
 * Lifetime numbers per fighter, credited only to player 1 (the human). `bestCombo` keeps the record, the rest
 * sum. CPUs, the Demo, CPU-vs-CPU Quick Matches and Practice never count.
 */
export const STAT_GROUPS = {
  offense: ['hits', 'damageDealt', 'specials', 'bestCombo', 'signatureFinishes', 'throws'],
  defense: ['blocks', 'parries', 'kosSuffered', 'perfectRounds'],
  style: ['jumps', 'reflects', 'armorHits', 'heals'],
  career: ['matches', 'wins', 'roundsWon', 'arcadeClears'],
} as const;

export type StatGroupId = keyof typeof STAT_GROUPS;
export type StatKey = (typeof STAT_GROUPS)[StatGroupId][number];
export type RunStats = StatBook<FighterId, StatKey>;

export const STAT_KEYS: readonly StatKey[] = Object.values(STAT_GROUPS).flat();
export const STAT_BESTS: StatBests<StatKey> = { bestCombo: 'max' };

/** Whether a match counts toward Stats: Arcade and Quick Match with a human player 1. */
export function countsForStats(session: { mode: GameMode; p1Cpu?: boolean; demo?: boolean }): boolean {
  return session.mode !== 'practice' && !session.p1Cpu && !session.demo;
}

/** Counts one engine event for `id`, the fighter player 1 plays this match. */
export function tallyEvent(run: RunStats, id: FighterId, event: GameEvent): void {
  const add = (key: StatKey, amount = 1) => addStat(run, id, key, amount);
  switch (event.type) {
    case 'hit':
      if (event.attacker !== 0) return;
      add('hits');
      add('damageDealt', event.damage);
      return;
    case 'special':
      // Projectile specials report their spawn too (with a style); count the move once.
      if (event.slot === 0 && !event.style) add('specials');
      return;
    case 'combo':
      if (event.slot === 0) recordStat(run, id, 'bestCombo', event.hits, 'max');
      return;
    case 'combo_finish':
      if (event.slot === 0) add('signatureFinishes');
      return;
    case 'throw':
      if (event.slot === 0) add('throws');
      return;
    case 'block':
      if (event.slot === 0) add('blocks');
      return;
    case 'parry':
      if (event.slot === 0) add('parries');
      return;
    case 'ko':
      if (event.loser === 0) add('kosSuffered');
      return;
    case 'round_end':
      if (event.winner !== 0) return;
      add('roundsWon');
      if (event.perfect) add('perfectRounds');
      return;
    case 'jump':
      if (event.slot === 0) add('jumps');
      return;
    case 'reflect':
      if (event.slot === 0) add('reflects');
      return;
    case 'armor':
      if (event.slot === 0) add('armorHits');
      return;
    case 'heal':
      if (event.slot === 0 && event.amount > 0) add('heals');
      return;
    case 'match_end':
      add('matches');
      if (event.winner === 0) add('wins');
      return;
  }
}

/** Run-end extra: player 1 beat the boss at the top of the Arcade ladder. */
export function tallyArcadeClear(run: RunStats, id: FighterId): void {
  addStat(run, id, 'arcadeClears');
}
