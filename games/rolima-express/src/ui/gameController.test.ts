import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIXED_DT } from '../engine/constants';
import type { GameConfig } from '../engine/types';
import { GameController } from './gameController';

const config: GameConfig = { mode: 'ride', levelId: 'timber_drop', pair: ['kavis', 'bia'], seed: 1 };

/** A connected Xbox-layout pad with the given button indices held. */
function stubPad(...held: number[]) {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: held.includes(i), value: 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, buttons, axes: [0, 0] }] });
}

describe('GameController', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('maps the keyboard to the input frame', () => {
    const c = new GameController(config);
    for (const code of ['Space', 'KeyS', 'KeyD', 'ShiftLeft']) expect(c.keyDown(code, false)).toBe(true);
    expect(c.currentInput()).toEqual({ jump: true, drop: true, lean: 1, swap: true });
    c.keyUp('KeyD');
    c.advance(FIXED_DT);
    c.keyDown('ArrowLeft', false);
    expect(c.currentInput().lean).toBe(-1);
    expect(c.keyDown('KeyQ', false)).toBe(false);
  });

  it('keeps a tap that is released before the next step held for one step', () => {
    const c = new GameController(config);
    c.keyDown('KeyW', false);
    c.keyUp('KeyW');
    expect(c.currentInput().jump).toBe(true);
    c.advance(FIXED_DT);
    expect(c.currentInput().jump).toBe(false);
  });

  it('maps the pad: A jumps, B drops, X swaps, and the launching press is ignored until released', () => {
    stubPad(0);
    const c = new GameController(config);
    c.pollGamepad();
    expect(c.currentInput().jump).toBe(false);
    stubPad();
    c.pollGamepad();
    stubPad(0, 1, 2);
    c.pollGamepad();
    expect(c.currentInput()).toMatchObject({ jump: true, drop: true, swap: true });
  });

  it('pauses totally: Esc or Start freezes time and drops held controls', () => {
    const c = new GameController(config);
    c.keyDown('Space', false);
    c.keyDown('Escape', false);
    expect(c.paused).toBe(true);
    expect(c.currentInput().jump).toBe(false);
    const time = c.state.phaseTime;
    c.advance(0.05);
    expect(c.state.phaseTime).toBe(time);
    stubPad();
    c.pollGamepad();
    stubPad(9);
    c.pollGamepad();
    expect(c.paused).toBe(false);
  });

  it('M mutes through the callback instead of acting as a control', () => {
    const c = new GameController(config);
    const onMute = vi.fn();
    c.onMute = onMute;
    c.keyDown('KeyM', false);
    c.keyDown('KeyM', true);
    expect(onMute).toHaveBeenCalledTimes(1);
  });

  it('typing SKIP clears the ride in debug builds only', () => {
    const debug = new GameController(config, { cheats: true });
    for (const code of ['KeyS', 'KeyK', 'KeyI', 'KeyP']) debug.keyDown(code, false);
    expect(debug.paused).toBe(false);
    expect(debug.state.phase).toBe('finished');
    expect(debug.state.result).toMatchObject({ kind: 'ride', cleared: true });

    const normal = new GameController(config);
    for (const code of ['KeyS', 'KeyK', 'KeyI', 'KeyP']) normal.keyDown(code, false);
    expect(normal.state.phase).not.toBe('finished');
  });

  it('shows the result only after the car coasts past the finish', () => {
    const c = new GameController(config, { cheats: true });
    c.cheatWin();
    expect(c.over).toBe(true);
    expect(c.result).toBeNull();
    for (let i = 0; i < 100; i++) c.advance(FIXED_DT);
    expect(c.result).toMatchObject({ kind: 'ride', levelId: 'timber_drop' });
  });

  it('Demo drives itself and cannot be paused', () => {
    const c = new GameController(config, { demo: true });
    c.pause();
    expect(c.paused).toBe(false);
    const x = c.state.car.x;
    for (let i = 0; i < 180; i++) c.advance(FIXED_DT);
    expect(c.state.car.x).toBeGreaterThan(x);
  });
});
