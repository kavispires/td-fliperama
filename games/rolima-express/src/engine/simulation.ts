import { friendIds, roleOf, rolePerks } from './characters';
import {
  BARREL_RADIUS,
  BARREL_WAKE_DISTANCE,
  BOOST_PAD_MULT,
  BOOST_PAD_SEC,
  BOUNCE_VELOCITY,
  CAR_HALF_H,
  CAR_HALF_W,
  CEILING_IGNORE_SEC,
  CHASE_CAP_SEC,
  CHASE_MINUS_SEC,
  CHASE_NEAR,
  CHASE_PLUS_SEC,
  CHASE_PX_PER_SEC,
  CHASE_START_SEC,
  COIN_BONUS_AT,
  COYOTE_SEC,
  ENDLESS_BUILD_AHEAD,
  ENDLESS_PRUNE_BEHIND,
  ENDLESS_SPEED_MAX_MULT,
  ENDLESS_SPEED_PER_KM,
  ENDLESS_SPEED_START,
  FIXED_DT,
  FLAME_CYCLE_SEC,
  FLAME_HEIGHT,
  FLAME_IDLE_SEC,
  FLAME_TELEGRAPH_SEC,
  FLAME_WIDTH,
  GATE_HEIGHT,
  GRAVITY,
  HAZARD_INSET,
  INVULN_SEC,
  JUMP_BUFFER_SEC,
  JUMP_CUT_MULT,
  JUMP_VELOCITY,
  LAND_TOLERANCE,
  LEAN_BOOST,
  LEAN_BRAKE,
  LIFT_CLACK_SEC,
  LIFT_SEC,
  LIFT_SPEED,
  MAX_FALL_SPEED,
  PICKUP_RADIUS,
  PX_PER_METER,
  RACE_CLEAR_RANK,
  RESPAWN_SEC,
  RIVAL_COUNT,
  RIVAL_HEAD_STARTS,
  RIVAL_SPEED_MULTS,
  RIVAL_STUN_MULT,
  RIVAL_STUN_SEC,
  ROLLING_BARREL_SPEED,
  SLOPE_SPEED_FACTOR,
  SNAP_DOWN,
  SPEED_ACCEL,
  STOMP_BURST_MULT,
  SWAP_COOLDOWN_SEC,
  UPPER_IGNORE_SEC,
  VISIBLE_AHEAD,
} from './constants';
import { getLevel } from './levels';
import { randomInt, seedFrom, shuffle } from './prng';
import {
  appendChunk,
  appendPrologue,
  buildLevelTrack,
  createBuilder,
  ENDLESS_GIMMICKS,
  emptyTrack,
  groundSlopeAt,
  groundYAt,
  isBoostAt,
  nextEndlessChunk,
  railsAt,
  railY,
  segmentAt,
} from './trackBuilder';
import type {
  Car,
  CheckpointSnapshot,
  FailCause,
  FlamePhase,
  FlameVent,
  FriendId,
  GameConfig,
  GameEvent,
  GameResult,
  GameState,
  HitCause,
  InputFrame,
  Rail,
  Rival,
  RolePerks,
  Track,
} from './types';

/** No buttons held. */
export const IDLE_INPUT: InputFrame = { jump: false, drop: false, lean: 0, swap: false };

// ---------------------------------------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------------------------------------

function newCar(track: Track, x: number): Car {
  const gy = groundYAt(track, x) ?? 250;
  return {
    x,
    y: gy - CAR_HALF_H,
    vy: 0,
    speed: 0,
    angle: Math.atan(groundSlopeAt(track, x)),
    surface: 'ground',
    railId: null,
    inverted: false,
    coyote: 0,
    jumpBuffer: 0,
    jumpRising: false,
    upperIgnore: 0,
    ceilingIgnore: 0,
    boostTimer: 0,
    burstTimer: 0,
    invuln: 0,
    airTime: 0,
    handsUp: 0,
  };
}

function rivalY(track: Track, x: number): { y: number; angle: number } {
  const seg = segmentAt(track.segments, x);
  if (!seg) return { y: (groundYAt(track, track.length - 1) ?? 250) - CAR_HALF_H, angle: 0 };
  if (seg.kind !== 'gap')
    return { y: (groundYAt(track, x) ?? seg.y0) - CAR_HALF_H, angle: Math.atan(groundSlopeAt(track, x)) };
  // Rivals never miss: they hop every gap on a scripted arc.
  const w = seg.x1 - seg.x0;
  const t = (x - seg.x0) / w;
  const height = Math.min(70, 18 + w * 0.3);
  const y = seg.y0 + (seg.y1 - seg.y0) * t - 4 * height * t * (1 - t);
  const slope = (seg.y1 - seg.y0) / w - (4 * height * (1 - 2 * t)) / w;
  return { y: y - CAR_HALF_H, angle: Math.atan(slope) * 0.6 };
}

function placeRival(track: Track, rival: Rival): void {
  const { y, angle } = rivalY(track, rival.x);
  rival.y = y;
  rival.angle = angle;
}

function makeRivals(
  state: GameState,
  pair: readonly [FriendId, FriendId],
  mode: GameConfig['rosterMode'],
): Rival[] {
  const pool = shuffle(
    state,
    friendIds(mode ?? 'classic').filter((id) => !pair.includes(id)),
  );
  const rivals: Rival[] = [];
  for (let index = 0; index < RIVAL_COUNT; index++) {
    const a = pool[(index * 2) % pool.length];
    const b = pool[(index * 2 + 1) % pool.length];
    const rival: Rival = {
      index,
      pair: [a, b],
      x: state.track.startX + RIVAL_HEAD_STARTS[index],
      y: 0,
      angle: 0,
      speed: 0,
      stun: 0,
      finishTime: null,
    };
    placeRival(state.track, rival);
    rivals.push(rival);
  }
  return rivals;
}

/**
 * Starts a ride (`mode: 'ride'`, needs `levelId`) or an Endless Coaster run. The car begins clacking up the
 * lift hill (`phase: 'lift'`).
 */
export function createGame(config: GameConfig): GameState {
  const level = config.mode === 'ride' ? getLevel(config.levelId ?? 'timber_drop') : null;
  const seed = seedFrom(config.seed ?? level?.id ?? 'endless');
  let track: Track;
  let endless: GameState['endless'] = null;
  if (level) {
    track = buildLevelTrack(level);
  } else {
    track = emptyTrack();
    const b = createBuilder(ENDLESS_GIMMICKS, ENDLESS_SPEED_START, track);
    appendPrologue(b);
    endless = { cursorX: b.x, cursorY: b.y, chunksBuilt: 0, nextId: b.nextId, lastChunk: null, milestone: 0 };
  }
  const state: GameState = {
    mode: config.mode,
    level,
    theme: level?.theme ?? 'boardwalk',
    gimmicks: level?.gimmicks ?? ENDLESS_GIMMICKS,
    dark: level?.gimmicks.includes('dark') ?? false,
    track,
    car: newCar(track, track.startX),
    seats: { front: config.pair[0], back: config.pair[1], lost: null, swapCooldown: 0 },
    parachute: null,
    shield: false,
    equalStats: config.equalStats ?? false,
    baseSpeed: level?.baseSpeed ?? ENDLESS_SPEED_START,
    coins: 0,
    letters: [],
    golden: false,
    coinBonusClaimed: false,
    phase: 'lift',
    phaseTime: 0,
    time: 0,
    tick: 0,
    checkpoint: null,
    rivals: [],
    rank: null,
    chase: null,
    endless,
    deaths: 0,
    result: null,
    rngState: seed,
    prevInput: IDLE_INPUT,
    events: [],
  };
  if (level?.gimmicks.includes('race')) {
    state.rivals = makeRivals(state, config.pair, config.rosterMode);
    state.rank = computeRank(state);
  }
  if (level?.gimmicks.includes('chase')) {
    state.chase = { villain: level.villain ?? 'yvolanda', timer: CHASE_START_SEC, villainX: 0, villainY: 0 };
    placeVillain(state);
  }
  if (endless) streamEndless(state);
  return state;
}

/** Hands the UI every event since the last call. */
export function drainEvents(state: GameState): GameEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

function emit(state: GameState, event: GameEvent): void {
  state.events.push(event);
}

// ---------------------------------------------------------------------------------------------------------
// Queries the renderer, HUD and autopilot share
// ---------------------------------------------------------------------------------------------------------

/** The active front-seat perks (neutral with `equalStats`). */
export function activePerks(state: GameState): RolePerks {
  return rolePerks(roleOf(state.seats.front), state.equalStats);
}

/** A flame vent's phase at ride time `time`. */
export function flamePhase(vent: FlameVent, time: number): FlamePhase {
  const t = (((time + vent.offset) % FLAME_CYCLE_SEC) + FLAME_CYCLE_SEC) % FLAME_CYCLE_SEC;
  if (t < FLAME_IDLE_SEC) return { phase: 'idle', remaining: FLAME_IDLE_SEC - t };
  if (t < FLAME_IDLE_SEC + FLAME_TELEGRAPH_SEC)
    return { phase: 'telegraph', remaining: FLAME_IDLE_SEC + FLAME_TELEGRAPH_SEC - t };
  return { phase: 'erupt', remaining: FLAME_CYCLE_SEC - t };
}

/** Distance travelled in meters (Endless score). */
export function distanceMeters(state: GameState): number {
  return Math.max(0, Math.floor((state.car.x - state.track.startX) / PX_PER_METER));
}

/** 0..1 progress to the finish arch (campaign rides). */
export function rideProgress(state: GameState): number {
  const { finishX, startX } = state.track;
  if (finishX === null) return 0;
  return Math.min(1, Math.max(0, (state.car.x - startX) / (finishX - startX)));
}

function currentRail(state: GameState): Rail | undefined {
  return state.track.rails.find((rail) => rail.id === state.car.railId);
}

function computeRank(state: GameState): number {
  const ahead = state.rivals.filter((r) => r.finishTime !== null || r.x > state.car.x).length;
  return ahead + 1;
}

// ---------------------------------------------------------------------------------------------------------
// The step
// ---------------------------------------------------------------------------------------------------------

/**
 * Advances the game one fixed 60 Hz step with the held `input`. Mutates `state` and queues events; does
 * nothing once the run is over. Pausing is the caller's job (just stop calling it).
 */
export function stepGame(state: GameState, input: InputFrame = IDLE_INPUT): GameState {
  const dt = FIXED_DT;
  const prev = state.prevInput;
  const pressed = {
    jump: input.jump && !prev.jump,
    drop: input.drop && !prev.drop,
    swap: input.swap && !prev.swap,
  };
  state.prevInput = { ...input };
  state.tick++;
  state.phaseTime += dt;
  updateParachute(state, dt);

  switch (state.phase) {
    case 'over':
      return state;
    case 'finished':
      coast(state, dt);
      return state;
    case 'lift':
      stepLift(state, dt);
      return state;
    case 'respawn':
      if (state.phaseTime >= RESPAWN_SEC) setPhase(state, 'ride');
      return state;
    case 'ride':
      break;
  }

  state.time += dt;
  if (state.mode === 'endless') updateEndlessSpeed(state);
  const car = state.car;
  const perks = activePerks(state);
  car.invuln = Math.max(0, car.invuln - dt);
  car.boostTimer = Math.max(0, car.boostTimer - dt);
  car.burstTimer = Math.max(0, car.burstTimer - dt);
  car.upperIgnore = Math.max(0, car.upperIgnore - dt);
  car.ceilingIgnore = Math.max(0, car.ceilingIgnore - dt);
  car.handsUp = Math.max(0, car.handsUp - dt);
  state.seats.swapCooldown = Math.max(0, state.seats.swapCooldown - dt);

  if (pressed.swap) trySwap(state);
  if (pressed.jump) car.jumpBuffer = JUMP_BUFFER_SEC;
  else car.jumpBuffer = Math.max(0, car.jumpBuffer - dt);

  moveCar(state, input, pressed.drop, perks, dt);
  if (state.phase !== 'ride') return state;

  const prevVents = state.track.vents.map((vent) => flamePhase(vent, state.time - dt).phase);
  announceVents(state, prevVents);
  updateBarrels(state, dt);
  touchPickups(state, perks);
  touchGates(state);
  touchBarrels(state, perks);
  touchVents(state);
  if (state.phase !== 'ride') return state;
  updateRivals(state, dt, perks);
  updateChase(state, dt);
  if (state.phase !== 'ride') return state;

  if (car.y - CAR_HALF_H > state.track.deathY) {
    fail(state, 'pit');
    return state;
  }
  if (state.track.checkpointX !== null && !state.checkpoint && car.x >= state.track.checkpointX) {
    takeSnapshot(state);
    emit(state, { type: 'checkpoint', x: state.track.checkpointX });
  }
  if (state.track.finishX !== null && car.x >= state.track.finishX) {
    finish(state);
    return state;
  }
  if (state.mode === 'endless') {
    const meters = distanceMeters(state);
    const endless = state.endless;
    if (endless && meters >= endless.milestone + 100) {
      endless.milestone = Math.floor(meters / 100) * 100;
      emit(state, { type: 'milestone', meters: endless.milestone });
    }
    streamEndless(state);
  }
  return state;
}

function setPhase(state: GameState, phase: GameState['phase']): void {
  state.phase = phase;
  state.phaseTime = 0;
}

function stepLift(state: GameState, dt: number): void {
  const car = state.car;
  const before = Math.floor((state.phaseTime - dt) / LIFT_CLACK_SEC);
  if (Math.floor(state.phaseTime / LIFT_CLACK_SEC) > before) emit(state, { type: 'liftClack' });
  car.speed = LIFT_SPEED;
  car.x += LIFT_SPEED * dt;
  followGround(state, car);
  if (state.phaseTime >= LIFT_SEC) {
    setPhase(state, 'ride');
    car.handsUp = 1.2;
    emit(state, { type: 'liftDone' });
  }
}

/** After the finish arch the car rolls on hands-up; rivals keep going. */
function coast(state: GameState, dt: number): void {
  const car = state.car;
  if (car.surface === 'air') {
    car.vy = Math.min(MAX_FALL_SPEED, car.vy + GRAVITY * dt);
    car.y += car.vy * dt;
    car.x += car.speed * dt;
    const gy = groundYAt(state.track, car.x);
    if (gy !== null && car.y + CAR_HALF_H >= gy) {
      car.surface = 'ground';
      car.inverted = false;
      car.vy = 0;
    }
  } else {
    car.speed += (state.baseSpeed * 0.7 - car.speed) * Math.min(1, dt * 2);
    car.x += car.speed * dt;
    if (car.surface === 'ceiling' || car.surface === 'upper') {
      car.surface = 'air';
      car.inverted = false;
    } else followGround(state, car);
  }
  for (const rival of state.rivals) {
    rival.x += state.baseSpeed * dt;
    placeRival(state.track, rival);
    if (rival.finishTime === null && state.track.finishX !== null && rival.x >= state.track.finishX) {
      rival.finishTime = state.time;
    }
  }
}

function followGround(state: GameState, car: Car): void {
  const gy = groundYAt(state.track, car.x);
  if (gy === null) return;
  car.y = gy - CAR_HALF_H;
  car.angle = Math.atan(groundSlopeAt(state.track, car.x));
}

function trySwap(state: GameState): void {
  const seats = state.seats;
  if (!seats.back || seats.swapCooldown > 0) return;
  [seats.front, seats.back] = [seats.back, seats.front];
  seats.swapCooldown = SWAP_COOLDOWN_SEC;
  emit(state, { type: 'swap', front: seats.front, back: seats.back });
}

// ---------------------------------------------------------------------------------------------------------
// Car physics
// ---------------------------------------------------------------------------------------------------------

function targetSpeed(state: GameState, lean: InputFrame['lean'], perks: RolePerks, slope: number): number {
  const car = state.car;
  let speed = state.baseSpeed;
  if (lean < 0) speed *= LEAN_BRAKE;
  else if (lean > 0) speed *= LEAN_BOOST * perks.leanBoostMult;
  if (car.boostTimer > 0) speed *= BOOST_PAD_MULT;
  if (car.burstTimer > 0) speed *= STOMP_BURST_MULT;
  speed *= 1 + SLOPE_SPEED_FACTOR * Math.sin(Math.atan(slope));
  return speed;
}

function jumpVelocity(perks: RolePerks): number {
  return JUMP_VELOCITY * Math.sqrt(perks.jumpPeakMult);
}

function bounceVelocity(perks: RolePerks): number {
  return BOUNCE_VELOCITY * Math.sqrt(perks.bouncePeakMult);
}

function launch(state: GameState, vy: number): void {
  const car = state.car;
  car.surface = 'air';
  car.railId = null;
  car.inverted = false;
  car.vy = vy;
  car.coyote = 0;
  car.jumpBuffer = 0;
  car.airTime = 0;
}

function moveCar(
  state: GameState,
  input: InputFrame,
  dropPressed: boolean,
  perks: RolePerks,
  dt: number,
): void {
  const car = state.car;
  const track = state.track;
  const onRails = car.surface !== 'air';

  // Speed only changes while the wheels are on a rail.
  if (onRails) {
    const slope = car.surface === 'ground' ? groundSlopeAt(track, car.x) : 0;
    const target = targetSpeed(state, input.lean, perks, slope);
    const step = SPEED_ACCEL * dt;
    car.speed =
      car.speed < target ? Math.min(target, car.speed + step) : Math.max(target, car.speed - step * 1.5);
  }

  // Drop: release the ceiling or fall through an upper rail.
  if (dropPressed && car.surface === 'ceiling') {
    car.surface = 'air';
    car.railId = null;
    car.inverted = false;
    car.vy = 40;
    car.ceilingIgnore = CEILING_IGNORE_SEC;
    emit(state, { type: 'ceilingDrop', x: car.x, y: car.y });
  } else if (dropPressed && car.surface === 'upper') {
    launch(state, 30);
    car.upperIgnore = UPPER_IGNORE_SEC;
    emit(state, { type: 'dropThrough' });
  }

  // Jump (buffered, with coyote time).
  const canJump =
    car.surface === 'ground' || car.surface === 'upper' || (car.surface === 'air' && car.coyote > 0);
  if (car.jumpBuffer > 0 && canJump) {
    launch(state, jumpVelocity(perks));
    car.jumpRising = true;
    emit(state, { type: 'jump', x: car.x, y: car.y });
  }
  if (car.jumpRising && (!input.jump || car.vy >= 0)) {
    if (!input.jump && car.vy < 0) car.vy *= JUMP_CUT_MULT;
    car.jumpRising = false;
  }

  if (car.surface === 'air') moveAirborne(state, dt);
  else moveOnRail(state, perks, dt);

  // Boost strips under the wheels.
  if (car.surface === 'ground' && isBoostAt(track, car.x)) {
    if (car.boostTimer <= 0) emit(state, { type: 'boost', x: car.x, y: car.y });
    car.boostTimer = BOOST_PAD_SEC;
    car.speed = Math.max(car.speed, state.baseSpeed * BOOST_PAD_MULT);
  }
}

function moveOnRail(state: GameState, perks: RolePerks, dt: number): void {
  const car = state.car;
  const track = state.track;
  const nextX = car.x + car.speed * dt;

  if (car.surface === 'ceiling' || car.surface === 'upper') {
    const rail = currentRail(state);
    if (!rail || nextX > rail.x1) {
      const wasCeiling = car.surface === 'ceiling';
      car.x = nextX;
      if (wasCeiling) {
        car.surface = 'air';
        car.railId = null;
        car.inverted = false;
        car.vy = 0;
        car.ceilingIgnore = CEILING_IGNORE_SEC;
        emit(state, { type: 'ceilingDrop', x: car.x, y: car.y });
      } else {
        const slope = rail ? (rail.y1 - rail.y0) / Math.max(1, rail.x1 - rail.x0) : 0;
        launch(state, Math.min(0, slope * car.speed));
        car.coyote = COYOTE_SEC + perks.coyoteBonus;
      }
      return;
    }
    car.x = nextX;
    const y = railY(rail, car.x);
    car.y = car.surface === 'ceiling' ? y + CAR_HALF_H : y - CAR_HALF_H;
    car.angle = Math.atan((rail.y1 - rail.y0) / Math.max(1, rail.x1 - rail.x0));
    return;
  }

  // Main ground.
  const gy = groundYAt(track, nextX);
  const currentBottom = car.y + CAR_HALF_H;
  if (gy === null || gy - currentBottom > SNAP_DOWN) {
    const slope = groundSlopeAt(track, car.x);
    car.x = nextX;
    launch(state, Math.min(0, slope * car.speed));
    car.coyote = COYOTE_SEC + perks.coyoteBonus;
    return;
  }
  car.x = nextX;
  car.y = gy - CAR_HALF_H;
  car.angle = Math.atan(groundSlopeAt(track, car.x));
}

function moveAirborne(state: GameState, dt: number): void {
  const car = state.car;
  const track = state.track;
  car.coyote = Math.max(0, car.coyote - dt);
  car.airTime += dt;
  if (car.airTime > 0.45 && car.vy > 0) car.handsUp = Math.max(car.handsUp, 0.3);
  const prevX = car.x;
  const prevY = car.y;
  car.vy = Math.min(MAX_FALL_SPEED, car.vy + GRAVITY * dt);
  let nextX = car.x + car.speed * dt;
  const nextY = car.y + car.vy * dt;

  // A pit wall: the ground ahead is above the wheels, so the car can't move into it.
  const aheadGround = groundYAt(track, nextX);
  const nextBottom = nextY + CAR_HALF_H;
  if (aheadGround !== null && nextBottom - aheadGround > Math.max(LAND_TOLERANCE, car.vy * dt + 2)) {
    const hereGround = groundYAt(track, prevX);
    if (hereGround === null) {
      nextX = prevX;
      car.speed = 0;
    }
  }
  car.x = nextX;
  car.y = nextY;
  car.angle = Math.atan2(car.vy, Math.max(60, car.speed)) * 0.5;

  // Ceiling rails catch a rising car.
  if (car.vy < 0 && car.ceilingIgnore <= 0) {
    const prevTop = prevY - CAR_HALF_H;
    const top = car.y - CAR_HALF_H;
    for (const rail of railsAt(track, car.x, 'ceiling')) {
      const ry = railY(rail, car.x);
      if (prevTop >= ry - 1 && top <= ry) {
        car.surface = 'ceiling';
        car.railId = rail.id;
        car.inverted = true;
        car.vy = 0;
        car.jumpRising = false;
        car.y = ry + CAR_HALF_H;
        car.handsUp = 0.6;
        emit(state, { type: 'ceilingLatch', x: car.x, y: ry });
        return;
      }
    }
  }

  if (car.vy < 0) return;
  const prevBottom = prevY + CAR_HALF_H;
  const bottom = car.y + CAR_HALF_H;

  // One-way upper rails catch a falling car from above.
  if (car.upperIgnore <= 0) {
    for (const rail of railsAt(track, car.x, 'upper')) {
      const ry = railY(rail, car.x);
      const prevRy = railY(rail, prevX);
      if (prevBottom <= prevRy + 1 && bottom >= ry) {
        land(state, 'upper', ry, rail.id);
        emit(state, { type: 'upperLand', x: car.x, y: ry });
        return;
      }
    }
  }

  const gy = groundYAt(track, car.x);
  if (gy !== null && bottom >= gy && bottom - gy <= Math.max(LAND_TOLERANCE, car.vy * dt + 2)) {
    land(state, 'ground', gy, null);
  }
}

function land(state: GameState, surface: 'ground' | 'upper', surfaceY: number, railId: number | null): void {
  const car = state.car;
  const hard = car.vy > 330;
  car.surface = surface;
  car.railId = railId;
  car.inverted = false;
  car.y = surfaceY - CAR_HALF_H;
  car.vy = 0;
  car.coyote = 0;
  car.jumpRising = false;
  car.airTime = 0;
  emit(state, { type: 'land', x: car.x, y: surfaceY, hard });
}

// ---------------------------------------------------------------------------------------------------------
// Pickups, hazards and the buddy system
// ---------------------------------------------------------------------------------------------------------

function overlapsPoint(car: Car, x: number, y: number, reach: number): boolean {
  return Math.abs(x - car.x) <= CAR_HALF_W + reach && Math.abs(y - car.y) <= CAR_HALF_H + reach;
}

function touchPickups(state: GameState, perks: RolePerks): void {
  const car = state.car;
  for (const p of state.track.pickups) {
    if (p.taken || Math.abs(p.x - car.x) > 80) continue;
    const good = !(p.kind === 'chase' && p.sign < 0) && !(p.kind === 'switch' && p.action === 'close');
    const base =
      p.kind === 'coin' || p.kind === 'letter' || p.kind === 'golden' ? PICKUP_RADIUS : BARREL_RADIUS;
    const reach = good ? base + perks.magnetBonus : base - 2;
    if (!overlapsPoint(car, p.x, p.y, reach)) continue;
    p.taken = true;
    switch (p.kind) {
      case 'coin':
        state.coins++;
        emit(state, { type: 'coin', x: p.x, y: p.y, total: state.coins });
        if (state.coins >= COIN_BONUS_AT && !state.coinBonusClaimed) claimCoinBonus(state);
        break;
      case 'letter':
        if (!state.letters.includes(p.letter)) state.letters.push(p.letter);
        emit(state, { type: 'letter', letter: p.letter, index: state.letters.length - 1, x: p.x, y: p.y });
        break;
      case 'golden':
        state.golden = true;
        emit(state, { type: 'golden', x: p.x, y: p.y });
        break;
      case 'buddy':
        emit(state, { type: 'buddyBarrel', x: p.x, y: p.y });
        restoreBuddy(state);
        break;
      case 'chase':
        if (state.chase) {
          const before = state.chase.timer;
          state.chase.timer =
            p.sign > 0
              ? Math.min(CHASE_CAP_SEC, before + CHASE_PLUS_SEC)
              : Math.max(0, before - CHASE_MINUS_SEC);
          emit(state, { type: 'chaseTime', delta: state.chase.timer - before, timer: state.chase.timer });
        }
        break;
      case 'switch': {
        const gate = state.track.gates.find((g) => g.id === p.gateId);
        if (!gate || gate.smashed) break;
        const open = p.action === 'open';
        if (gate.open !== open) {
          gate.open = open;
          emit(state, open ? { type: 'gateOpen', gateId: gate.id } : { type: 'gateClose', gateId: gate.id });
        }
        break;
      }
    }
  }
}

function claimCoinBonus(state: GameState): void {
  state.coinBonusClaimed = true;
  if (state.seats.lost) {
    emit(state, { type: 'coinBonus', reward: 'buddy' });
    restoreBuddy(state);
  } else {
    state.shield = true;
    emit(state, { type: 'coinBonus', reward: 'shield' });
    emit(state, { type: 'shield' });
  }
}

function restoreBuddy(state: GameState): void {
  const seats = state.seats;
  if (!seats.lost || seats.back) return;
  seats.back = seats.lost;
  seats.lost = null;
  state.parachute = null;
  emit(state, { type: 'buddyBack', riderId: seats.back });
}

/** Applies a hit; returns false while invulnerable. Shield first, then the front rider bails out, then a crash. */
function hitCar(state: GameState, cause: HitCause): boolean {
  const car = state.car;
  if (car.invuln > 0) return false;
  emit(state, { type: 'hit', cause, x: car.x, y: car.y });
  if (state.shield) {
    state.shield = false;
    car.invuln = INVULN_SEC;
    emit(state, { type: 'shieldBreak' });
    return true;
  }
  const seats = state.seats;
  if (seats.back) {
    const bailed = seats.front;
    seats.lost = bailed;
    seats.front = seats.back;
    seats.back = null;
    car.invuln = INVULN_SEC;
    state.parachute = { riderId: bailed, x: car.x, y: car.y - 20, age: 0 };
    emit(state, { type: 'buddyLost', riderId: bailed, x: car.x, y: car.y });
    return true;
  }
  fail(state, 'crash');
  return true;
}

function updateParachute(state: GameState, dt: number): void {
  const chute = state.parachute;
  if (!chute) return;
  chute.age += dt;
  chute.y += 28 * dt;
  chute.x += 18 * dt;
  if (chute.age > 3) state.parachute = null;
}

function touchGates(state: GameState): void {
  const car = state.car;
  for (const gate of state.track.gates) {
    if (gate.open || Math.abs(gate.x - car.x) > CAR_HALF_W) continue;
    if (car.y + CAR_HALF_H < gate.y - GATE_HEIGHT || car.inverted) continue;
    gate.open = true;
    gate.smashed = true;
    emit(state, { type: 'gateSmash', gateId: gate.id });
    hitCar(state, 'gate');
    if (state.phase !== 'ride') return;
  }
}

function updateBarrels(state: GameState, dt: number): void {
  const car = state.car;
  for (const barrel of state.track.barrels) {
    if (barrel.done) continue;
    if (!barrel.active) {
      if (barrel.spawnX - car.x < BARREL_WAKE_DISTANCE) barrel.active = true;
      else continue;
    }
    barrel.x -= ROLLING_BARREL_SPEED * dt;
    barrel.spin -= (ROLLING_BARREL_SPEED * dt) / BARREL_RADIUS;
    const gy = groundYAt(state.track, barrel.x);
    if (gy === null || barrel.x < car.x - 400) barrel.done = true;
    else barrel.y = gy - BARREL_RADIUS;
  }
}

function stomp(state: GameState, perks: RolePerks, target: 'barrel' | 'rival', x: number, y: number): void {
  const car = state.car;
  car.vy = bounceVelocity(perks);
  car.jumpRising = false;
  car.burstTimer = perks.stompBurstSec;
  car.handsUp = 0.5;
  emit(state, { type: 'stomp', target, x, y });
}

function touchBarrels(state: GameState, perks: RolePerks): void {
  const car = state.car;
  for (const barrel of state.track.barrels) {
    if (barrel.done || !barrel.active) continue;
    if (Math.abs(barrel.x - car.x) > CAR_HALF_W + BARREL_RADIUS - HAZARD_INSET) continue;
    if (Math.abs(barrel.y - car.y) > CAR_HALF_H + BARREL_RADIUS - HAZARD_INSET) continue;
    barrel.done = true;
    if (car.surface === 'air' && car.vy > 0 && car.y < barrel.y - BARREL_RADIUS / 2) {
      stomp(state, perks, 'barrel', barrel.x, barrel.y);
    } else if (perks.smashesBarrels) {
      emit(state, { type: 'barrelSmash', x: barrel.x, y: barrel.y });
    } else {
      hitCar(state, 'barrel');
      if (state.phase !== 'ride') return;
    }
  }
  for (const bumper of state.track.bumpers) {
    if (car.surface !== 'air' || car.vy <= 0) continue;
    if (Math.abs(bumper.x - car.x) > bumper.width / 2 + CAR_HALF_W / 2) continue;
    const top = bumper.y - 5;
    const bottom = car.y + CAR_HALF_H;
    if (bottom >= top && bottom - car.vy * FIXED_DT <= top + 1) {
      car.y = top - CAR_HALF_H;
      car.vy = bounceVelocity(perks);
      car.speed = bumper.speed;
      car.jumpRising = false;
      car.handsUp = 0.5;
      emit(state, { type: 'stomp', target: 'bumper', x: bumper.x, y: top });
    }
  }
}

function announceVents(state: GameState, previous: readonly FlamePhase['phase'][]): void {
  const car = state.car;
  for (const [index, vent] of state.track.vents.entries()) {
    if (vent.x < car.x - 200 || vent.x > car.x + VISIBLE_AHEAD + 40) continue;
    const now = flamePhase(vent, state.time).phase;
    if (now === previous[index]) continue;
    if (now === 'telegraph') emit(state, { type: 'flameTelegraph', ventId: vent.id });
    if (now === 'erupt') emit(state, { type: 'flameErupt', ventId: vent.id });
  }
}

function touchVents(state: GameState): void {
  const car = state.car;
  for (const vent of state.track.vents) {
    if (Math.abs(vent.x - car.x) > CAR_HALF_W + FLAME_WIDTH / 2 - HAZARD_INSET) continue;
    if (flamePhase(vent, state.time).phase !== 'erupt') continue;
    if (car.y + CAR_HALF_H - HAZARD_INSET < vent.y - FLAME_HEIGHT) continue;
    hitCar(state, 'flame');
    if (state.phase !== 'ride') return;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Gimmicks: race and chase
// ---------------------------------------------------------------------------------------------------------

function updateRivals(state: GameState, dt: number, perks: RolePerks): void {
  if (state.rivals.length === 0) return;
  const car = state.car;
  for (const rival of state.rivals) {
    rival.stun = Math.max(0, rival.stun - dt);
    const cruise = state.baseSpeed * RIVAL_SPEED_MULTS[rival.index % RIVAL_SPEED_MULTS.length];
    rival.speed = rival.stun > 0 ? cruise * RIVAL_STUN_MULT : cruise;
    rival.x += rival.speed * dt;
    placeRival(state.track, rival);
    if (rival.finishTime === null && state.track.finishX !== null && rival.x >= state.track.finishX) {
      rival.finishTime = state.time;
    }
    // Roof bounce: land on a rival from above for a speed burst; it gets stunned.
    if (
      rival.stun <= 0 &&
      car.surface === 'air' &&
      car.vy > 0 &&
      Math.abs(rival.x - car.x) < CAR_HALF_W * 1.6 &&
      car.y + CAR_HALF_H >= rival.y - CAR_HALF_H &&
      car.y + CAR_HALF_H - car.vy * dt <= rival.y - CAR_HALF_H + 6
    ) {
      rival.stun = RIVAL_STUN_SEC;
      stomp(state, perks, 'rival', rival.x, rival.y - CAR_HALF_H);
      emit(state, { type: 'rivalStomp', rivalIndex: rival.index });
    }
  }
  const rank = computeRank(state);
  if (rank !== state.rank) {
    state.rank = rank;
    emit(state, { type: 'rankChange', rank });
  }
}

function placeVillain(state: GameState): void {
  const chase = state.chase;
  if (!chase) return;
  chase.villainX = state.car.x - (CHASE_NEAR + chase.timer * CHASE_PX_PER_SEC);
  chase.villainY = (groundYAt(state.track, chase.villainX) ?? state.car.y + CAR_HALF_H) - 34;
}

function updateChase(state: GameState, dt: number): void {
  const chase = state.chase;
  if (!chase) return;
  chase.timer = Math.max(0, chase.timer - dt);
  placeVillain(state);
  if (chase.timer <= 0) fail(state, 'caught');
}

// ---------------------------------------------------------------------------------------------------------
// Checkpoints, failing and finishing
// ---------------------------------------------------------------------------------------------------------

function takeSnapshot(state: GameState): void {
  const x = state.track.checkpointX ?? state.car.x;
  state.checkpoint = {
    x,
    coins: state.coins,
    letters: [...state.letters],
    golden: state.golden,
    coinBonusClaimed: state.coinBonusClaimed,
    gateStates: Object.fromEntries(state.track.gates.map((g) => [g.id, g.open])),
    takenIds: state.track.pickups.filter((p) => p.taken && p.x < x).map((p) => p.id),
    rivals: state.rivals.map((r) => ({ x: r.x, finishTime: r.finishTime })),
  };
}

/** The snapshot a respawn restores: the photo checkpoint, or the very start. */
function restorePoint(state: GameState): CheckpointSnapshot {
  if (state.checkpoint) return state.checkpoint;
  return {
    x: state.track.startX,
    coins: 0,
    letters: [],
    golden: false,
    coinBonusClaimed: false,
    gateStates: Object.fromEntries(state.track.gates.map((g) => [g.id, g.initialOpen])),
    takenIds: [],
    rivals: state.rivals.map((r) => ({
      x: state.track.startX + RIVAL_HEAD_STARTS[r.index],
      finishTime: null,
    })),
  };
}

function fail(state: GameState, cause: FailCause): void {
  state.deaths++;
  emit(state, { type: 'fail', cause });
  if (state.mode === 'endless') {
    endRun(state, {
      kind: 'endless',
      distanceM: distanceMeters(state),
      coins: state.coins,
      timeSec: state.time,
    });
    setPhase(state, 'over');
    return;
  }
  respawn(state);
}

/**
 * Puts the car back at the checkpoint (or the lift hill) with both riders. Anything collected before the arch
 * stays collected; everything after it resets, so coins and letters can't be farmed.
 */
function respawn(state: GameState): void {
  const point = restorePoint(state);
  const track = state.track;
  const taken = new Set(point.takenIds);
  for (const p of track.pickups) p.taken = taken.has(p.id);
  state.coins = point.coins;
  state.letters = [...point.letters];
  state.golden = point.golden;
  state.coinBonusClaimed = point.coinBonusClaimed;
  for (const gate of track.gates) {
    gate.open = point.gateStates[gate.id] ?? gate.initialOpen;
    gate.smashed = false;
  }
  for (const barrel of track.barrels) {
    if (barrel.spawnX > point.x) {
      barrel.x = barrel.spawnX;
      barrel.y = (groundYAt(track, barrel.spawnX) ?? barrel.y + BARREL_RADIUS) - BARREL_RADIUS;
      barrel.active = false;
      barrel.done = false;
    }
  }
  for (const [index, rival] of state.rivals.entries()) {
    const saved = point.rivals[index];
    if (saved) {
      rival.x = saved.x;
      rival.finishTime = saved.finishTime;
    }
    rival.stun = 0;
    placeRival(track, rival);
  }
  const seats = state.seats;
  if (seats.lost && !seats.back) {
    seats.back = seats.lost;
    seats.lost = null;
  }
  state.parachute = null;
  state.shield = false;
  state.car = newCar(track, point.x);
  state.car.invuln = INVULN_SEC;
  if (state.chase) {
    state.chase.timer = CHASE_START_SEC;
    placeVillain(state);
  }
  if (state.rivals.length > 0) state.rank = computeRank(state);
  emit(state, { type: 'respawn', x: point.x });
  setPhase(state, state.checkpoint ? 'respawn' : 'lift');
}

function endRun(state: GameState, result: GameResult): void {
  state.result = result;
  emit(state, { type: 'finish', result });
}

function finish(state: GameState): void {
  const level = state.level;
  if (!level) return;
  const rank = state.rivals.length > 0 ? state.rivals.filter((r) => r.finishTime !== null).length + 1 : null;
  state.rank = rank;
  const cleared = rank === null || rank <= RACE_CLEAR_RANK;
  const letters = [...state.letters];
  endRun(state, {
    kind: 'ride',
    levelId: level.id,
    cleared,
    timeSec: Math.round(state.time * 100) / 100,
    coins: state.coins,
    letters,
    golden: state.golden,
    rank,
    firstPlace: rank === 1,
    stamps: {
      clear: cleared,
      coins: state.coins >= COIN_BONUS_AT,
      tarde: letters.length === 5,
      golden: state.golden,
    },
    deaths: state.deaths,
  });
  state.car.handsUp = 2;
  setPhase(state, 'finished');
}

/**
 * Debug SKIP: hands the player the current ride through the normal finish flow (first place in a race).
 * Returns false where there is nothing to win (Endless, or the run already ended).
 */
export function cheatWin(state: GameState): boolean {
  if (state.mode !== 'ride' || state.track.finishX === null) return false;
  if (state.phase === 'finished' || state.phase === 'over') return false;
  for (const rival of state.rivals) rival.finishTime = null;
  state.car.x = state.track.finishX;
  if (state.phase === 'lift') state.phase = 'ride';
  finish(state);
  return true;
}

// ---------------------------------------------------------------------------------------------------------
// Endless Coaster
// ---------------------------------------------------------------------------------------------------------

function updateEndlessSpeed(state: GameState): void {
  const km = distanceMeters(state) / 1000;
  state.baseSpeed = ENDLESS_SPEED_START * Math.min(ENDLESS_SPEED_MAX_MULT, 1 + km * ENDLESS_SPEED_PER_KM);
}

/** Builds seeded chunks ahead of the car and forgets track far behind it. */
function streamEndless(state: GameState): void {
  const endless = state.endless;
  if (!endless) return;
  const track = state.track;
  while (endless.cursorX - state.car.x < ENDLESS_BUILD_AHEAD) {
    const b = createBuilder(ENDLESS_GIMMICKS, state.baseSpeed, track);
    b.x = endless.cursorX;
    b.y = endless.cursorY;
    b.nextId = endless.nextId;
    const meters = (endless.cursorX - track.startX) / PX_PER_METER;
    const spec = nextEndlessChunk(state, endless.lastChunk, meters);
    appendChunk(b, { ...spec, buddy: endless.chunksBuilt % 5 === 4 });
    endless.cursorX = b.x;
    endless.cursorY = b.y;
    endless.nextId = b.nextId;
    endless.lastChunk = spec.kind;
    endless.chunksBuilt++;
  }
  const cutoff = state.car.x - ENDLESS_PRUNE_BEHIND;
  if (track.segments.length > 0 && track.segments[0].x1 < cutoff) {
    track.segments = track.segments.filter((s) => s.x1 >= cutoff);
    track.rails = track.rails.filter((r) => r.x1 >= cutoff);
    track.pickups = track.pickups.filter((p) => p.x >= cutoff);
    track.gates = track.gates.filter((g) => g.x >= cutoff);
    track.vents = track.vents.filter((v) => v.x >= cutoff);
    track.barrels = track.barrels.filter((r) => r.x >= cutoff && r.spawnX >= cutoff - 400);
    track.bumpers = track.bumpers.filter((p) => p.x >= cutoff);
    track.signs = track.signs.filter((s) => s.x >= cutoff);
  }
}

/** A random different pair for the title-screen Random Pair button (seeded). */
export function randomPair(rng: { rngState: number }, mode: GameConfig['rosterMode']): [FriendId, FriendId] {
  const ids = friendIds(mode ?? 'classic');
  const a = randomInt(rng, ids.length);
  let b = randomInt(rng, ids.length - 1);
  if (b >= a) b++;
  return [ids[a], ids[b]];
}

/**
 * A deep-enough copy for look-ahead (the autopilot's rollouts, tests): every mutable piece is copied, static
 * level data is shared.
 */
export function cloneState(state: GameState): GameState {
  const track = state.track;
  return {
    ...state,
    track: {
      ...track,
      segments: [...track.segments],
      rails: [...track.rails],
      pickups: track.pickups.map((p) => ({ ...p })),
      gates: track.gates.map((g) => ({ ...g })),
      vents: [...track.vents],
      barrels: track.barrels.map((r) => ({ ...r })),
      bumpers: [...track.bumpers],
      signs: [...track.signs],
    },
    car: { ...state.car },
    seats: { ...state.seats },
    parachute: state.parachute ? { ...state.parachute } : null,
    letters: [...state.letters],
    rivals: state.rivals.map((r) => ({ ...r, pair: [...r.pair] as Rival['pair'] })),
    chase: state.chase ? { ...state.chase } : null,
    endless: state.endless ? { ...state.endless } : null,
    prevInput: { ...state.prevInput },
    events: [],
  };
}
