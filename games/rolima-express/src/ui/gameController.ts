import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padPressed, STICK_DEADZONE } from '@shared/gamepad';
import { createAutopilot } from '../engine/autopilot';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { cheatWin, continueRun, createGame, drainEvents, stepGame } from '../engine/simulation';
import type { GameConfig, GameEvent, GameResult, GameState, InputFrame } from '../engine/types';

export type Control = 'jump' | 'drop' | 'left' | 'right' | 'swap';

/** Spec §7: Space/W/↑ jump, S/↓ drop, A/D or ←/→ lean, Shift/C/E swap. */
const KEY_CONTROLS: Record<string, Control> = {
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyS: 'drop',
  ArrowDown: 'drop',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'swap',
  ShiftRight: 'swap',
  KeyC: 'swap',
  KeyE: 'swap',
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEY = 'KeyM';

/** Xbox by position: A jump, B / D-pad down drop, X swap, D-pad left/right lean. */
const PAD_BUTTONS: [number, Control][] = [
  [0, 'jump'],
  [1, 'drop'],
  [13, 'drop'],
  [2, 'swap'],
  [14, 'left'],
  [15, 'right'],
];
const PAD_VIEW = 8;

/** How long the car coasts past the finish (or after an Endless crash) before the results show. */
export const RESULT_DELAY_SEC = 1.3;

export function keyControl(code: string): Control | undefined {
  return KEY_CONTROLS[code];
}

/**
 * Owns one ride: engine state, held controls from keyboard, gamepad and touch, the fixed 1/60 s accumulator,
 * pause, the Demo autopilot and the debug SKIP cheat. A press that starts and ends between two steps is still
 * held for one step, so quick taps never get lost.
 */
export class GameController {
  state: GameState;
  paused = false;
  readonly demo: boolean;
  onPauseToggle: (() => void) | null = null;
  onMute: (() => void) | null = null;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private padLean: -1 | 0 | 1 = 0;
  private tapped = new Set<Control>();
  private suppressedPad = new Set<number>();
  /** Start and View begin held so the confirm press that launched the ride can't pause or mute. */
  private padStartHeld = true;
  private padViewHeld = true;
  private accumulator = 0;
  private cheat: CheatCode | null;
  private autopilot: ((state: GameState) => InputFrame) | null;
  private readonly input: InputFrame = { jump: false, drop: false, lean: 0, swap: false };

  constructor(
    config: GameConfig,
    { cheats = false, demo = false }: { cheats?: boolean; demo?: boolean } = {},
  ) {
    this.state = createGame(config);
    this.demo = demo;
    this.autopilot = demo ? createAutopilot() : null;
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    for (const [index] of PAD_BUTTONS) this.suppressedPad.add(index);
  }

  /** The ride is decided (finish arch, or an Endless run's crash). */
  get over(): boolean {
    return this.state.phase === 'finished' || this.state.phase === 'over';
  }

  /** The result, once the car has coasted long enough to show it. */
  get result(): GameResult | null {
    if (!this.over || !this.state.result) return null;
    return this.state.phaseTime >= RESULT_DELAY_SEC ? this.state.result : null;
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    // The cheat goes first so SKIP's final P clears the ride instead of pausing.
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (PAUSE_KEYS.has(code)) {
      if (!repeat) this.togglePause();
      return true;
    }
    if (code === MUTE_KEY) {
      if (!repeat) this.onMute?.();
      return true;
    }
    const control = keyControl(code);
    if (!control) return false;
    if (!this.paused) {
      if (!repeat && !this.keys.has(control)) this.tapped.add(control);
      this.keys.add(control);
    }
    return true;
  }

  keyUp(code: string): void {
    const control = keyControl(code);
    if (control) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (this.paused) return;
      if (!this.touch.has(control)) this.tapped.add(control);
      this.touch.add(control);
    } else this.touch.delete(control);
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.padLean = 0;
    this.tapped.clear();
  }

  /** A ride crash is waiting for Try again / Quit. */
  get down(): boolean {
    return this.state.phase === 'down';
  }

  /** Try again after a crash: respawn from the checkpoint. */
  continueRun(): void {
    this.releaseAll();
    continueRun(this.state);
  }

  pause(): void {
    if (this.over || this.demo || this.down) return;
    this.paused = true;
    this.releaseAll();
  }

  resume(): void {
    this.paused = false;
  }

  togglePause(): void {
    if (this.onPauseToggle) this.onPauseToggle();
    else if (this.paused) this.resume();
    else this.pause();
  }

  private held(control: Control): boolean {
    return (
      this.keys.has(control) || this.touch.has(control) || this.pad.has(control) || this.tapped.has(control)
    );
  }

  pollGamepad(): void {
    const pad = connectedGamepad();
    const paused = this.paused;
    const next = new Set<Control>();
    for (const [index, control] of PAD_BUTTONS) {
      if (!padPressed(pad, index)) this.suppressedPad.delete(index);
      else if (paused) this.suppressedPad.add(index);
      else if (!this.suppressedPad.has(index)) next.add(control);
    }
    this.padLean = 0;
    if (pad && !paused) {
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      if (Math.abs(x) > STICK_DEADZONE) this.padLean = x > 0 ? 1 : -1;
      if (y > 0.7 && Math.abs(x) < 0.5) next.add('drop');
    }
    for (const control of next)
      if (!this.pad.has(control) && !this.keys.has(control) && !this.touch.has(control))
        this.tapped.add(control);
    this.cheat?.pad(pad, !paused);
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld && pad) this.togglePause();
    this.padStartHeld = start;
    const view = padPressed(pad, PAD_VIEW);
    if (view && !this.padViewHeld && pad) this.onMute?.();
    this.padViewHeld = view;
    this.pad = next;
  }

  currentInput(): InputFrame {
    const input = this.input;
    const digital = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    input.lean = (digital !== 0 ? digital : this.padLean) as InputFrame['lean'];
    input.jump = this.held('jump');
    input.drop = this.held('drop');
    input.swap = this.held('swap');
    return input;
  }

  advance(frameDt: number): void {
    if (!this.autopilot) this.pollGamepad();
    if (this.paused) return;
    this.accumulator += Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    while (this.accumulator >= FIXED_DT) {
      const input = this.autopilot ? this.autopilot(this.state) : this.currentInput();
      stepGame(this.state, input);
      this.tapped.clear();
      this.accumulator -= FIXED_DT;
    }
  }

  /** Debug: clears the ride instantly (also bound to SKIP / LB RB LB RB). */
  cheatWin(): boolean {
    return cheatWin(this.state);
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
