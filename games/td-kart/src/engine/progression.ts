import type { RosterMode } from '@shared/rosterMode';
import { ADVANCE_RANK, GP_POINTS, RECRUIT_RANK } from './constants';
import { BOSS_ID, inRoster, playableIds } from './racers';
import { CUP_TRACKS, TRACKS } from './tracks';
import type { CupId, EngineClass, RacerId, TrackId } from './types';

export type Trophy = 'gold' | 'silver' | 'bronze';

/** Persistent progress (spec section 9 `SaveData`, minus the audio settings kept by the store). */
export type Progress = {
  starterId: RacerId | null;
  unlockedRacers: RacerId[];
  /** Courses finished in the top 3 of a Grand Prix race. */
  clearedTracks: TrackId[];
  /** Keyed `${cup}_${cc}`. */
  cupTrophies: Record<string, Trophy>;
  /** Keyed `${track}_${cc}`. */
  bestTimesMs: Record<string, { lap: number; total: number }>;
  bossDefeated: boolean;
  rainbow8KartUnlocked: boolean;
  unlockAllPartyMode: boolean;
  /** The hub roster this progress was earned under (switching it asks to restart). */
  rosterMode: RosterMode;
};

export function defaultProgress(
  starterId: RacerId | null = null,
  rosterMode: RosterMode = 'classic',
): Progress {
  return {
    rosterMode,
    starterId,
    unlockedRacers: starterId ? [starterId] : [],
    clearedTracks: [],
    cupTrophies: {},
    bestTimesMs: {},
    bossDefeated: false,
    rainbow8KartUnlocked: false,
    unlockAllPartyMode: false,
  };
}

export function pointsForRank(rank: number): number {
  return GP_POINTS[rank - 1] ?? 0;
}

/** A course's owner under a roster: Extended Roster owners leave their course ownerless in Classic. */
export function trackOwner(trackId: TrackId, mode: RosterMode): RacerId | undefined {
  const owner = TRACKS[trackId].ownerId;
  return owner !== undefined && inRoster(owner, mode) ? owner : undefined;
}

export function allPlayableUnlocked(p: Progress): boolean {
  return playableIds(p.rosterMode).every((id) => p.unlockedRacers.includes(id));
}

/** Party Mode opens every racer of the active roster. */
export function isRacerUnlocked(p: Progress, id: RacerId): boolean {
  if (!inRoster(id, p.rosterMode)) return false;
  return p.unlockAllPartyMode || p.unlockedRacers.includes(id);
}

/** 200cc opens with a cup won (gold) on 150cc; the other classes are always open. */
export function isCcUnlocked(p: Progress, cc: EngineClass): boolean {
  if (cc !== '200cc' || p.unlockAllPartyMode) return true;
  return Object.entries(p.cupTrophies).some(([key, trophy]) => key.endsWith('_150cc') && trophy === 'gold');
}

/** The class a race actually runs at: a locked pick (e.g. after a save reset) falls back to 150cc. */
export function playableCc(p: Progress, cc: EngineClass): EngineClass {
  return isCcUnlocked(p, cc) ? cc : '150cc';
}

/** The four friend cups are always open; the Rainbow Cup (boss showdown) needs every friend (9 or 12). */
export function isCupOpen(p: Progress, cup: CupId): boolean {
  return cup !== 'rainbow' || p.unlockAllPartyMode || allPlayableUnlocked(p);
}

/**
 * Courses for Single Race / Time Trial: a friend's course once that friend is in your roster (or
 * cleared), an ownerless course once cleared in a Grand Prix, Fliperama Prism once the boss is beaten.
 */
export function isTrackUnlocked(p: Progress, trackId: TrackId): boolean {
  if (p.unlockAllPartyMode) return true;
  const owner = trackOwner(trackId, p.rosterMode);
  if (owner === BOSS_ID) return p.bossDefeated;
  return (owner !== undefined && p.unlockedRacers.includes(owner)) || p.clearedTracks.includes(trackId);
}

/**
 * The 7 CPU opponents for a cup: always that cup's track owners, filled from the rest of the active
 * roster in `order` (the App shuffles it in Extended, where 11 friends compete for 7 seats).
 */
export function cupField(
  cup: CupId,
  player: RacerId,
  mode: RosterMode = 'classic',
  order: readonly RacerId[] = playableIds(mode),
): RacerId[] {
  const owners = CUP_TRACKS[cup]
    .map((t) => trackOwner(t, mode))
    .filter((id): id is RacerId => id !== undefined && id !== player && id !== BOSS_ID);
  const rest = order.filter(
    (id) => id !== player && !owners.includes(id) && id !== BOSS_ID && inRoster(id, mode),
  );
  return [...owners, ...rest].slice(0, 7);
}

export type RaceOutcome = {
  rank: number;
  /** Whether the race was the player's last attempt in the GP flow (5th-8th means retry). */
  advance: boolean;
  recruited: RacerId | null;
  homeCleared: TrackId | null;
};

/**
 * Applies one GP race's result: top 4 advance (5th-8th retry), and a top-3 finish on a locked owner's
 * home course recruits them. Mutates `p`.
 */
export function applyGpRace(p: Progress, trackId: TrackId, player: RacerId, rank: number): RaceOutcome {
  const owner = trackOwner(trackId, p.rosterMode);
  const out: RaceOutcome = { rank, advance: rank <= ADVANCE_RANK, recruited: null, homeCleared: null };
  if (rank > RECRUIT_RANK) return out;
  if (!p.clearedTracks.includes(trackId)) p.clearedTracks.push(trackId);
  if (owner === player) {
    out.homeCleared = trackId;
  } else if (owner !== undefined && owner !== BOSS_ID && !p.unlockedRacers.includes(owner)) {
    p.unlockedRacers.push(owner);
    out.recruited = owner;
  }
  return out;
}

export function trophyForPlace(place: number): Trophy | null {
  return place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null;
}

const TROPHY_RANK: Record<Trophy, number> = { gold: 3, silver: 2, bronze: 1 };

/** Records a cup trophy, keeping the best one per cup/cc. Returns the trophy earned (if any). */
export function awardTrophy(p: Progress, cup: CupId, cc: EngineClass, place: number): Trophy | null {
  const trophy = trophyForPlace(place);
  if (!trophy) return null;
  const key = `${cup}_${cc}`;
  const prev = p.cupTrophies[key];
  if (!prev || TROPHY_RANK[trophy] > TROPHY_RANK[prev]) p.cupTrophies[key] = trophy;
  return trophy;
}

export type Standing = { racerId: RacerId; points: number; lastRank: number };

/** Adds a race's points to the standings and sorts them (ties: better last-race rank). */
export function addRacePoints(
  standings: Standing[],
  results: readonly { racerId: RacerId; rank: number }[],
): Standing[] {
  const map = new Map(standings.map((s) => [s.racerId, { ...s }]));
  for (const r of results) {
    const s = map.get(r.racerId) ?? { racerId: r.racerId, points: 0, lastRank: r.rank };
    s.points += pointsForRank(r.rank);
    s.lastRank = r.rank;
    map.set(r.racerId, s);
  }
  return [...map.values()].sort((a, b) => b.points - a.points || a.lastRank - b.lastRank);
}

/** Beating Kafladidristemarmaris makes him playable and opens the 8-kart Rainbow race. */
export function applyBossWin(p: Progress): void {
  if (!p.unlockedRacers.includes(BOSS_ID)) p.unlockedRacers.push(BOSS_ID);
  p.bossDefeated = true;
  p.rainbow8KartUnlocked = true;
}

/** Records a Time Trial run; returns which bests were improved. */
export function recordTimeTrial(
  p: Progress,
  trackId: TrackId,
  cc: EngineClass,
  lapMs: number,
  totalMs: number,
): { lap: boolean; total: boolean } {
  const key = `${trackId}_${cc}`;
  const prev = p.bestTimesMs[key];
  const lap = !prev || lapMs < prev.lap;
  const total = !prev || totalMs < prev.total;
  p.bestTimesMs[key] = { lap: lap ? lapMs : prev.lap, total: total ? totalMs : prev.total };
  return { lap, total };
}

/** Bests for a course/class, if any. */
export function bestTime(
  p: Progress,
  trackId: TrackId,
  cc: EngineClass,
): { lap: number; total: number } | null {
  return p.bestTimesMs[`${trackId}_${cc}`] ?? null;
}
