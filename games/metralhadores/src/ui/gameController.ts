import { CheatCode } from '@shared/cheat';
import { connectedGamepad, PAD_START, padPressed } from '@shared/gamepad';
import { type Autopilot, createAutopilot } from '../engine/autopilot';
import { FIXED_DT, MAX_FRAME_DT } from '../engine/constants';
import { cheatWin, createGame, drainEvents, stepGame } from '../engine/simulation';
import type { GameConfig, GameEvent, GameState, InputState } from '../engine/types';

export type Control = 'left' | 'right' | 'dash' | 'bomb' | 'fire';

/** Spec §4: A/D or arrows move, Space/Shift dash, E/K bomb; J fires in a hold-to-fire Trophy Room horde. */
const KEY_CONTROLS: Record<string, Control> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyE: 'bomb',
  KeyK: 'bomb',
  KeyJ: 'fire',
};
const PAUSE_KEYS = new Set(['KeyP', 'Escape', 'Enter']);
const MUTE_KEY = 'KeyM';

/** Xbox by position: A / B dash, X / RB bomb, RT fire (hold-to-fire hordes). */
const PAD_BUTTONS: [number, Control][] = [
  [0, 'dash'],
  [1, 'dash'],
  [2, 'bomb'],
  [5, 'bomb'],
  [7, 'fire'],
];
const STICK_DEADZONE = 0.35;

/** Cosmetic freezes (never inside the engine): a beat on elite/boss kills, slow-mo for the finale. */
const HIT_STOP = { elite: 0.05, boss: 0.18 };
const FINALE_SLOWMO = 0.35;
/** Game seconds of the finale played in slow-mo (the burst); the rest runs at full speed. */
const FINALE_SLOWMO_TIME = 1.2;

export function keyControl(code: string): Control | undefined {
  return KEY_CONTROLS[code];
}

/**
 * Owns one stage run: engine state, held controls from keyboard, gamepad and touch, the fixed 1/60 s
 * accumulator, pause, hit-stop and the debug SKIP cheat. Dash and bomb latch on the press edge.
 */
export class GameController {
  state: GameState;
  onPauseToggle: (() => void) | null = null;
  onMute: (() => void) | null = null;
  private keys = new Set<Control>();
  private touch = new Set<Control>();
  private pad = new Set<Control>();
  private padX = 0;
  private latched = new Set<Control>();
  private suppressedPad = new Set<number>();
  /** Starts held so the confirm press that launched the stage can't pause on frame one. */
  private padStartHeld = true;
  private accumulator = 0;
  private hitStop = 0;
  private cheat: CheatCode | null;
  private autopilot: Autopilot | null;
  private readonly input: InputState = { moveX: 0, dashPressed: false, bombPressed: false };

  constructor(
    config: GameConfig,
    { cheats = false, demo = false }: { cheats?: boolean; demo?: boolean } = {},
  ) {
    this.state = createGame(config);
    this.autopilot = demo ? createAutopilot() : null;
    this.cheat = cheats ? new CheatCode(() => cheatWin(this.state)) : null;
    for (const [index] of PAD_BUTTONS) this.suppressedPad.add(index);
  }

  get paused(): boolean {
    return this.state.paused;
  }

  get over(): boolean {
    return this.state.phase === 'won' || this.state.phase === 'lost';
  }

  /** Returns true when the key is a game control (so the caller can prevent scrolling). */
  keyDown(code: string, repeat: boolean): boolean {
    // The cheat goes first so SKIP's final P wins the stage instead of pausing.
    if (this.cheat?.key(code, repeat, !this.paused)) return true;
    if (PAUSE_KEYS.has(code)) {
      if (!repeat) this.togglePause();
      return true;
    }
    if (code === MUTE_KEY) {
      if (!repeat) this.onMute?.();
      return true;
    }
    if (code === 'Tab') return true;
    const control = keyControl(code);
    if (!control) return false;
    if (!repeat && !this.keys.has(control)) this.press(control);
    this.keys.add(control);
    return true;
  }

  keyUp(code: string): void {
    const control = keyControl(code);
    if (control) this.keys.delete(control);
  }

  setTouch(control: Control, down: boolean): void {
    if (down) {
      if (!this.touch.has(control)) this.press(control);
      this.touch.add(control);
    } else this.touch.delete(control);
  }

  releaseAll(): void {
    this.keys.clear();
    this.touch.clear();
    this.pad.clear();
    this.padX = 0;
    this.latched.clear();
  }

  pause(): void {
    if (this.over) return;
    this.state.paused = true;
    this.releaseAll();
  }

  resume(): void {
    this.state.paused = false;
  }

  togglePause(): void {
    if (this.onPauseToggle) this.onPauseToggle();
    else if (this.paused) this.resume();
    else this.pause();
  }

  /** Debug: clears the stage instantly (also bound to SKIP / LB RB LB RB). */
  cheatWin(): void {
    cheatWin(this.state);
  }

  private press(control: Control): void {
    if (this.paused) return;
    if (control === 'dash' || control === 'bomb') this.latched.add(control);
  }

  private held(control: Control): boolean {
    return this.keys.has(control) || this.touch.has(control) || this.pad.has(control);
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
    this.padX = 0;
    if (pad && !paused) {
      const x = pad.axes[0] ?? 0;
      if (Math.abs(x) > STICK_DEADZONE) this.padX = Math.sign(x);
      if (padPressed(pad, 14)) this.padX = -1;
      if (padPressed(pad, 15)) this.padX = 1;
    }
    for (const control of next) {
      if (!this.pad.has(control) && !this.keys.has(control) && !this.touch.has(control)) this.press(control);
    }
    this.cheat?.pad(pad, !paused);
    const start = padPressed(pad, PAD_START);
    if (start && !this.padStartHeld && pad) this.togglePause();
    this.padStartHeld = start;
    this.pad = next;
  }

  currentInput(): InputState {
    const input = this.input;
    const digital = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    input.moveX = digital !== 0 ? digital : this.padX;
    input.dashPressed = this.latched.has('dash');
    input.bombPressed = this.latched.has('bomb');
    input.fireHeld = this.held('fire');
    return input;
  }

  advance(frameDt: number): void {
    if (!this.autopilot) this.pollGamepad();
    if (this.paused) return;
    let dt = Math.min(Math.max(frameDt, 0), MAX_FRAME_DT);
    if (this.hitStop > 0) {
      const frozen = Math.min(this.hitStop, dt);
      this.hitStop -= frozen;
      dt -= frozen;
    }
    if (this.state.phase === 'finale' && this.state.phaseTimer < FINALE_SLOWMO_TIME) dt *= FINALE_SLOWMO;
    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      const input = this.autopilot ? this.autopilot.next(this.state) : this.currentInput();
      const before = this.state.events.length;
      stepGame(this.state, input, FIXED_DT);
      this.latched.clear();
      this.accumulator -= FIXED_DT;
      for (let i = before; i < this.state.events.length; i++) {
        const e = this.state.events[i];
        if (e.type === 'kill' && (e.boss || e.elite))
          this.hitStop = Math.max(this.hitStop, e.boss ? HIT_STOP.boss : HIT_STOP.elite);
        else if (e.type === 'boss_defeated') this.hitStop = Math.max(this.hitStop, HIT_STOP.boss);
      }
      if (this.hitStop > 0) {
        this.accumulator = 0;
        break;
      }
    }
  }

  drainEvents(): GameEvent[] {
    return drainEvents(this.state);
  }
}
