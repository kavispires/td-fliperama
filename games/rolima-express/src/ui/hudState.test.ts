import { describe, expect, it, vi } from 'vitest';
import { cheatWin, createGame, stepGame } from '../engine/simulation';
import type { EndlessResult, RideResult } from '../engine/types';
import { formatTime, hudSnapshot, type ResultRecorder, recordResult, sameHud } from './hudState';

function recorder(): ResultRecorder {
  return {
    recordRide: vi.fn(() => ({ firstClear: true, newStamps: 1, newBestTime: true, newFriend: null })),
    recordEndless: vi.fn(() => true),
    goldenUnlocked: vi.fn(() => false),
    secretUnlocked: vi.fn(() => false),
    bestDistanceM: vi.fn(() => 120),
  };
}

const ride = { kind: 'ride', levelId: 'timber_drop', cleared: true } as RideResult;
const endless: EndlessResult = { kind: 'endless', distanceM: 120, coins: 9, timeSec: 30 };

describe('recordResult', () => {
  it('never saves a Demo run', () => {
    const save = recorder();
    expect(recordResult(ride, true, save)).toBeNull();
    expect(recordResult(endless, true, save)).toBeNull();
    expect(save.recordRide).not.toHaveBeenCalled();
    expect(save.recordEndless).not.toHaveBeenCalled();
  });

  it('stamps a ride and reports a Golden Car unlocked by it', () => {
    const save = recorder();
    vi.mocked(save.goldenUnlocked).mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(recordResult(ride, false, save)).toEqual({
      kind: 'ride',
      update: { firstClear: true, newStamps: 1, newBestTime: true, newFriend: null },
      goldenUnlocked: true,
      secretUnlocked: false,
    });
  });

  it('reports the secret rider joining on this ride', () => {
    const save = recorder();
    vi.mocked(save.secretUnlocked).mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(recordResult(ride, false, save)).toMatchObject({ secretUnlocked: true, goldenUnlocked: false });
  });

  it('records an Endless run', () => {
    const save = recorder();
    expect(recordResult(endless, false, save)).toEqual({
      kind: 'endless',
      newBest: true,
      bestDistanceM: 120,
    });
  });
});

describe('hudSnapshot', () => {
  it('changes only when something the HUD shows changes', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['kavis', 'bia'], seed: 1 });
    const first = hudSnapshot(state, false);
    expect(first).toMatchObject({ front: 'kavis', back: 'bia', coins: 0, letters: '', rank: null });
    expect(sameHud(first, hudSnapshot(state, false))).toBe(true);
    expect(sameHud(first, hudSnapshot(state, true))).toBe(false);
    cheatWin(state);
    stepGame(state);
    expect(hudSnapshot(state, false).phase).toBe('finished');
  });

  it('shows the active power in tenths, the beat clock and the stomp chain', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['kavis', 'bia'], seed: 1 });
    expect(hudSnapshot(state, false)).toMatchObject({ power: null, beat: null, combo: 0 });
    state.power = { id: 'magnet', timer: 3.21, duration: 8 };
    state.beat = { beat: 3, bar: 2, solid: 'pink' };
    state.car.stompCombo = 2;
    expect(hudSnapshot(state, false)).toMatchObject({
      power: 'magnet',
      powerLeft: 33,
      powerTotal: 80,
      beat: 3,
      beatSolid: 'pink',
      combo: 2,
    });
  });
});

it('formats ride times as m:ss.cc', () => {
  expect(formatTime(75.456)).toBe('1:15.46');
  expect(formatTime(5)).toBe('0:05.00');
});
