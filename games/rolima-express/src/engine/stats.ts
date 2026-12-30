import { PX_PER_METER } from './constants';
import type { GameEvent, RiderId, Seats } from './types';

/**
 * One friend's lifetime numbers. Actions go to whoever is driving (front seat) when they happen; seat meters
 * go to both riders (driver / co-pilot). `bestChain` and `endlessBestM` are bests, everything else sums.
 */
export type RiderStats = {
  coins: number;
  letters: number;
  goldenMugs: number;
  powerBarrels: number;
  boxes: number;
  jumps: number;
  enemyStomps: number;
  crateStomps: number;
  rivalStomps: number;
  /** Longest mid-air stomp chain (enemies and crates). */
  bestChain: number;
  barrelsSmashed: number;
  pitFalls: number;
  crashes: number;
  caught: number;
  hits: number;
  /** Times this friend bailed out in the parachute. */
  bailOuts: number;
  /** Runs this friend started in the car (either seat). */
  played: number;
  cleared: number;
  derbyWins: number;
  endlessBestM: number;
  /** Meters ridden in the front seat (driving) while riding. */
  driverM: number;
  /** Meters ridden in the back seat (co-pilot) while riding. */
  copilotM: number;
};

export type StatKey = keyof RiderStats;

/** Stats per rider; riders without any numbers are absent. */
export type RunStats = Partial<Record<RiderId, RiderStats>>;

export const STAT_KEYS: readonly StatKey[] = [
  'coins',
  'letters',
  'goldenMugs',
  'powerBarrels',
  'boxes',
  'jumps',
  'enemyStomps',
  'crateStomps',
  'rivalStomps',
  'bestChain',
  'barrelsSmashed',
  'pitFalls',
  'crashes',
  'caught',
  'hits',
  'bailOuts',
  'played',
  'cleared',
  'derbyWins',
  'endlessBestM',
  'driverM',
  'copilotM',
];

/** Stats that keep the best value instead of summing. */
export const MAX_STATS: ReadonlySet<StatKey> = new Set(['bestChain', 'endlessBestM']);

export function emptyStats(): RiderStats {
  return Object.fromEntries(STAT_KEYS.map((key) => [key, 0])) as RiderStats;
}

function statsOf(run: RunStats, id: RiderId): RiderStats {
  let stats = run[id];
  if (!stats) {
    stats = emptyStats();
    run[id] = stats;
  }
  return stats;
}

/** Counts one engine event for `front`, the rider driving when it happened (a bail-out goes to who bailed). */
export function tallyEvent(run: RunStats, front: RiderId, event: GameEvent): void {
  const driver = () => statsOf(run, front);
  switch (event.type) {
    case 'coin':
      driver().coins++;
      break;
    case 'letter':
      driver().letters++;
      break;
    case 'golden':
      driver().goldenMugs++;
      break;
    case 'powerStart':
      driver().powerBarrels++;
      break;
    case 'boxBreak':
      driver().boxes++;
      break;
    case 'jump':
      driver().jumps++;
      break;
    case 'stomp': {
      const stats = driver();
      if (event.target === 'barrel') stats.barrelsSmashed++;
      else if (event.target === 'enemy' || event.target === 'crate') {
        if (event.target === 'enemy') stats.enemyStomps++;
        else stats.crateStomps++;
        stats.bestChain = Math.max(stats.bestChain, event.combo + 1);
      }
      break;
    }
    case 'rivalStomp':
      driver().rivalStomps++;
      break;
    case 'barrelSmash':
      driver().barrelsSmashed++;
      break;
    case 'fail':
      driver()[event.cause === 'pit' ? 'pitFalls' : event.cause === 'crash' ? 'crashes' : 'caught']++;
      break;
    case 'hit':
      driver().hits++;
      break;
    case 'buddyLost':
      statsOf(run, event.riderId).bailOuts++;
      break;
    case 'finish': {
      const result = event.result;
      const stats = driver();
      if (result.kind === 'endless') stats.endlessBestM = Math.max(stats.endlessBestM, result.distanceM);
      else {
        if (result.cleared) stats.cleared++;
        if (result.rank === 1) stats.derbyWins++;
      }
      break;
    }
  }
}

/** A run started: both riders in the car get a ride played. */
export function tallyStart(run: RunStats, front: RiderId, back: RiderId | null): void {
  statsOf(run, front).played += 1;
  if (back) statsOf(run, back).played += 1;
}

/** One riding step: the car moved `dx` px, so both seats ride those meters (front: driver, back: co-pilot). */
export function tallyRide(run: RunStats, seats: Pick<Seats, 'front' | 'back'>, dx: number): void {
  const meters = Math.max(0, dx) / PX_PER_METER;
  statsOf(run, seats.front).driverM += meters;
  if (seats.back) statsOf(run, seats.back).copilotM += meters;
}

/** Folds `b` into a copy of `a`: counts sum, bests keep the max. */
export function mergeStats(a: RunStats, b: RunStats): RunStats {
  const out: RunStats = {};
  for (const [id, stats] of Object.entries(a) as [RiderId, RiderStats][]) out[id] = { ...stats };
  for (const [id, stats] of Object.entries(b) as [RiderId, RiderStats][]) {
    const into = statsOf(out, id);
    for (const key of STAT_KEYS)
      into[key] = MAX_STATS.has(key) ? Math.max(into[key], stats[key]) : into[key] + stats[key];
  }
  return out;
}
