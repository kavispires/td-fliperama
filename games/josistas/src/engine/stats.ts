import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import type { BeatAction, GameEvent, JosistaId, MatchResult, SeatOccupant } from './types';

/**
 * Lifetime per-Josista numbers for the Stats screen. Everything goes to the Captain (South, the player's seat);
 * the Rookie stand-in and the Demo never count. Bests keep the max, everything else sums.
 */
export const STAT_KEYS = [
  'perfects',
  'goods',
  'misses',
  'bestStreak',
  'points',
  'passHits',
  'liftHits',
  'dropHits',
  'holdHits',
  'feintHits',
  'sipHits',
  'acrossHits',
  'freezeHits',
  'slamHits',
  'emphasisHits',
  'coloursCollected',
  'coloursLost',
  'collectFumbles',
  'matches',
  'stagesCleared',
  'cups',
  'endlessBestBpm',
  'endlessBestStreak',
  'd20Rolls',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];
export type JosistaStats = StatBook<JosistaId, StatKey>;

export const STAT_BESTS: StatBests<StatKey> = {
  bestStreak: 'max',
  endlessBestBpm: 'max',
  endlessBestStreak: 'max',
};

/** Hits per move family: the two halves of a feint, sip and freeze share a column. */
export const MOVE_HIT_KEY: Record<BeatAction, StatKey> = {
  pass: 'passHits',
  lift: 'liftHits',
  drop: 'dropHits',
  hold: 'holdHits',
  feint_fwd: 'feintHits',
  feint_back: 'feintHits',
  sip: 'sipHits',
  sip_release: 'sipHits',
  across: 'acrossHits',
  freeze: 'freezeHits',
  thaw: 'freezeHits',
  slam: 'slamHits',
};

/** The Josista credited for a match: the Captain in the South seat (never the Rookie stand-in). */
export function creditedJosista(seats: readonly SeatOccupant[]): JosistaId | null {
  const captain = seats[0];
  return captain && captain !== 'rookie' ? captain : null;
}

/** A match started. */
export function tallyStart(run: JosistaStats, id: JosistaId): void {
  addStat(run, id, 'matches');
}

/** Counts one drained engine event for the Captain. */
export function tallyEvent(run: JosistaStats, id: JosistaId, event: GameEvent): void {
  switch (event.type) {
    case 'judged': {
      const judgment = event.judgment;
      addStat(run, id, judgment === 'perfect' ? 'perfects' : judgment === 'good' ? 'goods' : 'misses');
      if (event.points > 0) addStat(run, id, 'points', event.points);
      if (judgment !== 'miss') {
        addStat(run, id, MOVE_HIT_KEY[event.action]);
        if (event.emphasis) addStat(run, id, 'emphasisHits');
      }
      break;
    }
    case 'colour_collected':
      addStat(run, id, 'coloursCollected');
      break;
    case 'colour_lost':
      addStat(run, id, 'coloursLost');
      break;
    case 'collect_fumble':
      if (!event.absorbed) addStat(run, id, 'collectFumbles');
      break;
    case 'd20':
      addStat(run, id, 'd20Rolls');
      break;
    case 'match_end':
      tallyResult(run, id, event.result);
      break;
  }
}

function tallyResult(run: JosistaStats, id: JosistaId, result: MatchResult): void {
  recordStat(run, id, 'bestStreak', result.bestStreak);
  if (result.mode === 'endless') {
    recordStat(run, id, 'endlessBestStreak', result.bestStreak);
    recordStat(run, id, 'endlessBestBpm', result.bestBpm);
  } else if (result.cleared) addStat(run, id, 'stagesCleared');
}

/** A cup run finished with a trophy. */
export function tallyCup(run: JosistaStats, id: JosistaId): void {
  addStat(run, id, 'cups');
}
