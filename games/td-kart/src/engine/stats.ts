import { addStat, recordStat, type StatBests, type StatBook } from '@shared/stats';
import type { GameEvent, GameMode, RacerId, RaceState } from './types';

/** Lifetime numbers per racer (the Stats screen). `bestLapMs` and `bestRank` are records (lowest wins). */
export const KART_STAT_KEYS = [
  'races',
  'wins',
  'podiums',
  'laps',
  'bestLapMs',
  'bestRank',
  'wrongWays',
  'hops',
  'driftSparks',
  'miniTurbos',
  'jumps',
  'rescues',
  'wallHits',
  'itemBoxes',
  'itemsUsed',
  'hitsTaken',
  'spins',
  'coins',
  'coinsLost',
  'rainbowWins',
] as const;

export type KartStatKey = (typeof KART_STAT_KEYS)[number];
export type KartStatBook = StatBook<RacerId, KartStatKey>;

export const KART_STAT_BESTS: StatBests<KartStatKey> = { bestLapMs: 'min', bestRank: 'min' };

/** The human kart of one race: only its events count, credited to the racer it drives. */
export type StatDriver = {
  kartId: string;
  racerId: RacerId;
  mode: GameMode;
  /** Karts on the grid (1 in Time Trial, 2 in the 1v1 showdown). */
  field: number;
};

/** Who a race credits: the human kart, or nobody when the engine drives it (the title-screen demo). */
export function statDriver(state: RaceState): StatDriver | null {
  const human = state.karts.find((k) => k.isHuman);
  if (!human || state.config.autopilot) return null;
  return {
    kartId: human.id,
    racerId: state.config.playerRacer,
    mode: state.config.mode,
    field: state.karts.length,
  };
}

/** Plain per-kart events and the stat each one counts. */
const COUNTS: Partial<Record<GameEvent['type'], KartStatKey>> = {
  wrong_way: 'wrongWays',
  hop: 'hops',
  drift_spark: 'driftSparks',
  mini_turbo: 'miniTurbos',
  jump: 'jumps',
  rescue: 'rescues',
  wall: 'wallHits',
  item_box: 'itemBoxes',
  item_use: 'itemsUsed',
  hit: 'hitsTaken',
  spin: 'spins',
  coin: 'coins',
};

/** Counts one engine event for the human kart's racer; other karts' events are ignored. */
export function tallyEvent(run: KartStatBook, driver: StatDriver, event: GameEvent): void {
  if (!('kartId' in event) || event.kartId !== driver.kartId) return;
  const id = driver.racerId;
  const key = COUNTS[event.type];
  if (key) {
    addStat(run, id, key);
    return;
  }
  switch (event.type) {
    case 'coins_lost':
      addStat(run, id, 'coinsLost', event.count);
      break;
    case 'lap':
      addStat(run, id, 'laps');
      recordStat(run, id, 'bestLapMs', event.lapMs, 'min');
      break;
    case 'finish': {
      // The finish line closes the last lap (no `lap` event for it); its time comes from `recordLapTimes`.
      addStat(run, id, 'races');
      addStat(run, id, 'laps');
      if (driver.field < 2) break;
      recordStat(run, id, 'bestRank', event.rank, 'min');
      if (event.rank === 1) {
        addStat(run, id, 'wins');
        if (driver.mode === 'boss_showdown') addStat(run, id, 'rainbowWins');
      }
      if (event.rank <= Math.min(3, driver.field - 1)) addStat(run, id, 'podiums');
      break;
    }
  }
}

/** Run-end extra: the finished kart's lap times (the final lap has no `lap` event) feed the best lap. */
export function recordLapTimes(run: KartStatBook, racerId: RacerId, lapTimesMs: readonly number[]): void {
  for (const ms of lapTimesMs) recordStat(run, racerId, 'bestLapMs', ms, 'min');
}
