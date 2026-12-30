import { distanceMeters, rideProgress } from '../engine/simulation';
import type { FriendId, GameResult, GameState, Letter, VillainId } from '../engine/types';
import type { RideRecordUpdate } from '../state/useSaveStore';

/** What the React HUD shows, pushed only when something changed (rounded so it doesn't churn every frame). */
export type HudSnapshot = {
  mode: GameState['mode'];
  phase: GameState['phase'];
  paused: boolean;
  coins: number;
  letters: string;
  golden: boolean;
  front: FriendId;
  back: FriendId | null;
  lost: FriendId | null;
  canSwap: boolean;
  shield: boolean;
  /** Chase countdown in tenths of a second, or null. */
  chase: number | null;
  villain: VillainId | null;
  rank: number | null;
  racers: number;
  /** 0–1000 (per-mille) along the ride. */
  progress: number;
  meters: number;
};

export function hudSnapshot(state: GameState, paused: boolean): HudSnapshot {
  const seats = state.seats;
  return {
    mode: state.mode,
    phase: state.phase,
    paused,
    coins: state.coins,
    letters: state.letters.join(''),
    golden: state.golden,
    front: seats.front,
    back: seats.back,
    lost: seats.lost,
    canSwap: seats.back !== null && seats.swapCooldown <= 0,
    shield: state.shield,
    chase: state.chase ? Math.ceil(state.chase.timer * 10) : null,
    villain: state.chase?.villain ?? null,
    rank: state.rank,
    racers: state.rivals.length + 1,
    progress: state.mode === 'ride' ? Math.round(rideProgress(state) * 1000) : 0,
    meters: Math.floor(distanceMeters(state)),
  };
}

export function sameHud(a: HudSnapshot | null, b: HudSnapshot): boolean {
  return !!a && (Object.keys(b) as (keyof HudSnapshot)[]).every((key) => a[key] === b[key]);
}

export function hudLetters(hud: HudSnapshot): Letter[] {
  return hud.letters.split('') as Letter[];
}

/** What the result screen shows besides the run itself. */
export type Outcome =
  | { kind: 'ride'; update: RideRecordUpdate; goldenUnlocked: boolean }
  | { kind: 'endless'; newBest: boolean; bestDistanceM: number };

/** The save actions a finished run may call. */
export type ResultRecorder = {
  recordRide: (result: Extract<GameResult, { kind: 'ride' }>) => RideRecordUpdate;
  recordEndless: (result: Extract<GameResult, { kind: 'endless' }>) => boolean;
  goldenUnlocked: () => boolean;
  bestDistanceM: () => number;
};

/** Saves a finished run, except in Demo mode (demos never write saves, records or unlocks). */
export function recordResult(result: GameResult, demo: boolean, save: ResultRecorder): Outcome | null {
  if (demo) return null;
  if (result.kind === 'endless') {
    const newBest = save.recordEndless(result);
    return { kind: 'endless', newBest, bestDistanceM: save.bestDistanceM() };
  }
  const before = save.goldenUnlocked();
  const update = save.recordRide(result);
  return { kind: 'ride', update, goldenUnlocked: !before && save.goldenUnlocked() };
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = total - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, '0')}`;
}
