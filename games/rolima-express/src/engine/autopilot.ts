import { CAR_HALF_W, FIXED_DT, ROLLING_BARREL_SPEED, VISIBLE_AHEAD } from './constants';
import { activePerks, cloneState, stepGame } from './simulation';
import { groundYAt } from './trackBuilder';
import type { GameEvent, GameState, InputFrame } from './types';

/** How a candidate plan uses the jump button (or Drop). */
type JumpPlan = 'none' | 'full' | 'short' | 'drop';

/** A candidate move: lean, and how (and after how many frames) to press jump / Drop. */
type Plan = { lean: InputFrame['lean']; jump: JumpPlan; delay: number };

/** Frames of look-ahead per candidate (1.4 s). */
const HORIZON = 84;
/** Frames a short hop holds the button. */
const SHORT_HOLD = 5;
/** Frames a full jump holds the button at most. */
const FULL_HOLD = 30;
/** A "wait" plan only starts reflex-jumping after this many frames, so it really means "not now". */
const WAIT_FRAMES = 6;
/** Delayed moves the pilot also considers (frames from now). */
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
    case 'stomp':
      return event.target === 'enemy' || event.target === 'crate' ? 25 : 0;
    case 'powerStart':
      return 60;
    case 'tntBlast':
      return 80;
    case 'switchFlip':
      return event.up ? 40 : -40;
    case 'cannonEnter':
      return state.rivals.length > 0 ? 60 : 0;
    case 'finish':
      return 1_000;
    default:
      return 0;
  }
}

/** True while the car flies through an updraft column (the pilot then holds Jump to glide). */
function inUpdraft(state: GameState): boolean {
  const car = state.car;
  return car.surface === 'air' && state.track.updrafts.some((u) => car.x >= u.x0 - 10 && car.x <= u.x1);
}

/** A reflex the rollouts use after the planned opening: jump off lips, over rolling barrels and onto enemies. */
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
  for (const e of state.track.enemies) {
    if (e.defeated || !e.activated || Math.abs(e.y - car.y) > 30) continue;
    const dx = e.x - car.x;
    if (dx > 0 && dx < car.speed * 0.3 + CAR_HALF_W) return true;
  }
  for (const crate of state.crates) {
    const dx = crate.x - car.x;
    if (crate.landed && dx > 0 && dx < car.speed * 0.3 + CAR_HALF_W) return true;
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
    let drop = false;
    if (frame === plan.delay && plan.jump === 'drop') drop = true;
    else if (frame === plan.delay && plan.jump !== 'none') {
      hold = plan.jump === 'full' ? FULL_HOLD : SHORT_HOLD;
    } else if (hold === 0 && !prevJump && frame >= Math.max(plan.delay, WAIT_FRAMES) && reflexJump(sim)) {
      hold = FULL_HOLD;
    }
    if (hold > 0) {
      jump = true;
      hold--;
      if (sim.car.surface === 'air' && sim.car.vy >= 0) hold = 0;
    }
    if (inUpdraft(sim) && frame >= plan.delay) jump = true;
    if (sim.car.surface === 'cannon' && sim.car.cannonHeld > 0.15 && !prevJump) jump = true;
    prevJump = jump;
    stepGame(sim, { jump, drop, lean: plan.lean, swap: false });
    for (const event of sim.events) score += eventScore(sim, event) * (1 - frame / (HORIZON * 3));
    sim.events = [];
    if (sim.phase !== 'ride') break;
  }
  return score;
}

/** Hazards that make timing (brake / boost) matter on screen right now. */
function timingHazards(state: GameState): boolean {
  const car = state.car;
  const t = state.track;
  const near = (x: number) => x > car.x - 40 && x < car.x + VISIBLE_AHEAD;
  return (
    t.vents.some((v) => near(v.x)) ||
    t.pendulums.some((p) => near(p.pivotX)) ||
    t.crumbles.some((c) => !c.fallen && near(c.x0)) ||
    t.rails.some((r) => r.beat && r.x1 > car.x - 40 && r.x0 < car.x + VISIBLE_AHEAD) ||
    t.enemies.some((e) => !e.defeated && near(e.x)) ||
    t.walls.some((w) => !w.broken && near(w.x)) ||
    state.reticles.length > 0 ||
    state.crates.length > 0
  );
}

/**
 * Creates the Demo / attract-mode pilot. It only looks at what is on screen: each frame it plays a few
 * candidate moves (wait, full jump, short hop, Drop; brake / boost leans near timing hazards) forward over the
 * visible stretch of track and keeps the safest, richest one. It glides through updrafts and fires rotating
 * cannons once a rollout says the shot is safe. Call the returned function once per fixed step and feed its
 * frame to `stepGame`.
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
    if (car.surface === 'cannon') {
      hold = 0;
      const jump =
        !lastJump && car.cannonHeld > 0.15 && rollout(state, { lean, jump: 'full', delay: 0 }) > -1_000;
      lastJump = jump;
      return { jump, drop: false, lean, swap: false };
    }
    const preferred: InputFrame['lean'] = state.rivals.length > 0 || state.chase || state.snowball ? 1 : 0;
    const canJump =
      car.surface === 'ground' || car.surface === 'upper' || (car.surface === 'air' && car.coyote > 0);
    const busy = hold > 0;
    let drop = false;
    if (!busy && (canJump || state.tick % 6 === 0)) {
      const leans: InputFrame['lean'][] = timingHazards(state)
        ? [preferred, 0, -1, 1]
        : [preferred, ...(preferred ? [0 as const] : [])];
      const plans: Omit<Plan, 'lean'>[] = [{ jump: 'none', delay: 0 }];
      if (canJump && !lastJump) plans.push({ jump: 'full', delay: 0 }, { jump: 'short', delay: 0 });
      if (car.surface === 'upper') plans.push({ jump: 'drop', delay: 0 });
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
      // Nothing safe right now: maybe a move a moment later is.
      if (bestScore < -1_000) {
        for (const delay of DELAYS) consider({ lean: best.lean, jump: 'full', delay });
        if (car.surface === 'upper')
          for (const delay of DELAYS) consider({ lean: best.lean, jump: 'drop', delay });
      }
      lean = best.lean;
      if (best.delay === 0) {
        if (best.jump === 'drop') drop = true;
        else if (best.jump !== 'none') hold = best.jump === 'full' ? FULL_HOLD : SHORT_HOLD;
      }
    }
    let jump = false;
    if (hold > 0) {
      jump = true;
      hold--;
      if (car.surface === 'air' && car.vy >= 0 && car.airTime > FIXED_DT * 2) hold = 0;
    }
    if (inUpdraft(state)) jump = true;
    lastJump = jump;
    return { jump, drop, lean, swap: false };
  };
}
