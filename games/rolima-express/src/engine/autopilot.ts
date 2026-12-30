import { CAR_HALF_W, FIXED_DT, ROLLING_BARREL_SPEED, VISIBLE_AHEAD } from './constants';
import { activePerks, cloneState, stepGame } from './simulation';
import { groundYAt } from './trackBuilder';
import type { GameEvent, GameState, InputFrame } from './types';

/** How a candidate plan uses the jump button. */
type JumpPlan = 'none' | 'full' | 'short';

/** A candidate move: lean, and how (and after how many frames) to press jump. */
type Plan = { lean: InputFrame['lean']; jump: JumpPlan; delay: number };

/** Frames of look-ahead per candidate (1.4 s). */
const HORIZON = 84;
/** Frames a short hop holds the button. */
const SHORT_HOLD = 5;
/** Frames a full jump holds the button at most. */
const FULL_HOLD = 30;
/** A "wait" plan only starts reflex-jumping after this many frames, so it really means "not now". */
const WAIT_FRAMES = 6;
/** Delayed full jumps the pilot also considers (frames from now). */
const DELAYS = [8, 16, 26] as const;

/** What each event is worth to the pilot. */
function eventScore(state: GameState, event: GameEvent): number {
  switch (event.type) {
    case 'fail':
      return -100_000;
    case 'hit':
      return -20_000;
    case 'coin':
      return 10;
    case 'letter':
      return 400;
    case 'golden':
      return 600;
    case 'buddyBarrel':
      return state.seats.lost ? 300 : 5;
    case 'chaseTime':
      return event.delta * 40;
    case 'gateOpen':
      return 40;
    case 'gateClose':
      return -60;
    case 'rivalStomp':
      return 30;
    case 'finish':
      return 1_000;
    default:
      return 0;
  }
}

/** A reflex the rollouts use after the planned opening: jump off lips and over rolling barrels. */
function reflexJump(state: GameState): boolean {
  const car = state.car;
  if (car.surface !== 'ground' && car.surface !== 'upper') return false;
  const ahead = car.x + Math.max(8, car.speed * 0.08);
  if (car.surface === 'ground' && groundYAt(state.track, ahead) === null) return true;
  if (car.surface === 'upper') {
    const rail = state.track.rails.find((r) => r.id === car.railId);
    if (rail && rail.x1 - car.x < car.speed * 0.08 && groundYAt(state.track, rail.x1 + 30) === null)
      return true;
  }
  if (activePerks(state).smashesBarrels) return false;
  for (const barrel of state.track.barrels) {
    if (!barrel.active || barrel.done) continue;
    const dx = barrel.x - car.x;
    if (dx > 0 && dx < (car.speed + ROLLING_BARREL_SPEED) * 0.42 + CAR_HALF_W) return true;
  }
  return false;
}

/** Plays a plan forward on a copy of the game and scores what happens. */
function rollout(start: GameState, plan: Plan): number {
  const sim = cloneState(start);
  let score = plan.jump === 'none' ? 0 : -2 - plan.delay * 0.01;
  let hold = 0;
  let prevJump = sim.prevInput.jump;
  // Past the horizon, keep flying until the car lands so a doomed jump is never scored as safe.
  for (let frame = 0; frame < HORIZON || (frame < HORIZON + 90 && sim.car.surface === 'air'); frame++) {
    let jump = false;
    if (frame === plan.delay && plan.jump !== 'none') {
      hold = plan.jump === 'full' ? FULL_HOLD : SHORT_HOLD;
    } else if (hold === 0 && !prevJump && frame >= Math.max(plan.delay, WAIT_FRAMES) && reflexJump(sim)) {
      hold = FULL_HOLD;
    }
    if (hold > 0) {
      jump = true;
      hold--;
      if (sim.car.surface === 'air' && sim.car.vy >= 0) hold = 0;
    }
    prevJump = jump;
    stepGame(sim, { jump, drop: false, lean: plan.lean, swap: false });
    for (const event of sim.events) score += eventScore(sim, event) * (1 - frame / (HORIZON * 3));
    sim.events = [];
    if (sim.phase !== 'ride') break;
  }
  return score;
}

/**
 * Creates the Demo / attract-mode pilot. It only looks at what is on screen: each frame it plays a few
 * candidate moves (wait, full jump, short hop; and on flame, race and chase rides also brake / boost leans)
 * forward over the visible stretch of track and keeps the safest, richest one. Call the returned function
 * once per fixed step and feed its frame to `stepGame`.
 */
export function createAutopilot(): (state: GameState) => InputFrame {
  let hold = 0;
  let lastJump = false;
  let lean: InputFrame['lean'] = 0;
  return (state) => {
    const car = state.car;
    if (state.phase !== 'ride') {
      hold = 0;
      lastJump = false;
      return { jump: false, drop: false, lean: 0, swap: false };
    }
    const preferred: InputFrame['lean'] = state.rivals.length > 0 || state.chase ? 1 : 0;
    const canJump =
      car.surface === 'ground' || car.surface === 'upper' || (car.surface === 'air' && car.coyote > 0);
    const busy = hold > 0;
    if (!busy && (canJump || state.tick % 6 === 0)) {
      const vents = state.track.vents.some((v) => v.x > car.x - 40 && v.x < car.x + VISIBLE_AHEAD);
      const leans: InputFrame['lean'][] = vents
        ? [preferred, 0, -1, 1]
        : [preferred, ...(preferred ? [0 as const] : [])];
      const plans: Omit<Plan, 'lean'>[] = [{ jump: 'none', delay: 0 }];
      if (canJump && !lastJump) plans.push({ jump: 'full', delay: 0 }, { jump: 'short', delay: 0 });
      let best: Plan = { lean: preferred, jump: 'none', delay: 0 };
      let bestScore = Number.NEGATIVE_INFINITY;
      const consider = (plan: Plan) => {
        const score = rollout(state, plan);
        if (score > bestScore + 0.5) {
          bestScore = score;
          best = plan;
        }
      };
      for (const l of new Set(leans)) for (const plan of plans) consider({ lean: l, ...plan });
      // Nothing safe right now: maybe a jump a moment later is.
      if (bestScore < -1_000) for (const delay of DELAYS) consider({ lean: best.lean, jump: 'full', delay });
      lean = best.lean;
      if (best.jump !== 'none' && best.delay === 0) hold = best.jump === 'full' ? FULL_HOLD : SHORT_HOLD;
    }
    let jump = false;
    if (hold > 0) {
      jump = true;
      hold--;
      if (car.surface === 'air' && car.vy >= 0 && car.airTime > FIXED_DT * 2) hold = 0;
    }
    lastJump = jump;
    return { jump, drop: false, lean, swap: false };
  };
}
