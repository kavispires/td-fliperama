import { createGame, NO_INPUT, stepGame } from './simulation';
import type { GameConfig, GameState, InputState } from './types';

export function makeGame(overrides: Partial<GameConfig> = {}): GameState {
  return createGame({ characterId: 'flaviane', stageIndex: 0, seed: 1234, ...overrides });
}

export function input(patch: Partial<InputState> = {}): InputState {
  return { ...NO_INPUT, ...patch };
}

/** Skips the intro banner and clears the opening spawns so a test starts mid-stage with an empty street. */
export function playing(s: GameState): GameState {
  s.phase = 'playing';
  s.phaseTimer = 0;
  s.spawnTimer = 999;
  for (const e of s.enemies) e.active = false;
  return s;
}

export function run(s: GameState, seconds: number, patch: Partial<InputState> = {}): void {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) stepGame(s, input(patch));
}
