import { friendIds, riderPerks } from './characters';
import {
  BALLOON_FALL_MULT,
  BALLOON_GRAVITY_MULT,
  BARREL_RADIUS,
  BARREL_WAKE_DISTANCE,
  BOOST_PAD_MULT,
  BOOST_PAD_SEC,
  BOUNCE_VELOCITY,
  CAMERA_LEAD_X,
  CANNON_AUTO_SEC,
  CANNON_IGNORE_SEC,
  CANNON_RADIUS,
  CANNON_ROTATE_MAX_SEC,
  CAR_HALF_H,
  CAR_HALF_W,
  CAR_SEATS,
  CEILING_IGNORE_SEC,
  CHASE_CAP_SEC,
  CHASE_MINUS_SEC,
  CHASE_NEAR,
  CHASE_PLUS_SEC,
  CHASE_PX_PER_SEC,
  CHASE_START_SEC,
  COIN_BONUS_AT,
  COUNTDOWN_MARKS,
  COYOTE_SEC,
  CRASH_POP_VY,
  CRASH_SEC,
  CRASH_SPIN,
  CRATE_FALL_VY,
  CRATE_HALF,
  CRUMBLE_DELAY_SEC,
  DRIFTER_BOB,
  DRIFTER_BOB_SEC,
  DROP_BUFFER_SEC,
  DROP_SNAP_VY,
  ENDLESS_BUILD_AHEAD,
  ENDLESS_PRUNE_BEHIND,
  ENDLESS_SPEED_MAX_MULT,
  ENDLESS_SPEED_PER_KM,
  ENDLESS_SPEED_START,
  ENEMY_HALF_H,
  ENEMY_HALF_W,
  ENEMY_WAKE_MARGIN,
  FAST_RAIL_MULT,
  FIXED_DT,
  FLAME_CYCLE_SEC,
  FLAME_HEIGHT,
  FLAME_IDLE_SEC,
  FLAME_TELEGRAPH_SEC,
  FLAME_WIDTH,
  FLARE_SEC,
  GATE_HEIGHT,
  GLAMOUR_POPPED_REACH,
  GLITTER_SMASH_COINS,
  GRAVITY,
  HAZARD_INSET,
  HIGH_BOUNCE_MULT,
  INVULN_SEC,
  JUMP_BUFFER_SEC,
  JUMP_CUT_MULT,
  JUMP_VELOCITY,
  LAND_TOLERANCE,
  LEAN_BOOST,
  LEAN_BRAKE,
  LIFT_CLACK_SEC,
  LIFT_LONG_SEC,
  LIFT_LONG_SPEED,
  LIFT_SEC,
  LIFT_SPEED,
  LOW_BOUNCE_MULT,
  MAGNET_PULL_ACCEL,
  MAGNET_PULL_START,
  MAGNET_REACH,
  MAX_FALL_SPEED,
  MYSTERY_BOX_HALF,
  NITRO_MULT,
  PICKUP_RADIUS,
  POPPED_COIN_SEC,
  POWER_SEC,
  PX_PER_METER,
  RACE_CLEAR_RANK,
  RESPAWN_SEC,
  RETICLE_EVERY_SEC,
  RETICLE_LEAD_SEC,
  RETICLE_SEC,
  RIVAL_COUNT,
  RIVAL_HEAD_STARTS,
  RIVAL_SPEED_MULTS,
  RIVAL_STUN_MULT,
  RIVAL_STUN_SEC,
  ROLLING_BARREL_SPEED,
  SLOPE_SPEED_FACTOR,
  SLOW_MO_MULT,
  SNAP_DOWN,
  SNOWBALL_MAX_GAP,
  SNOWBALL_PUSHBACK,
  SNOWBALL_RADIUS,
  SNOWBALL_SPEED_MULT,
  SNOWBALL_START_GAP,
  SPEED_ACCEL,
  SPRING_BOUNCE_PEAK,
  SPRING_RUNWAY_SEC,
  SPRING_SAFE_SCALES,
  STOMP_BURST_MULT,
  STOMP_COINS,
  STOMP_MIN_VY,
  SWAP_COOLDOWN_SEC,
  TOSS_MAX,
  TOSS_SEC,
  TUMBLE_SEC,
  TUMBLE_VX,
  TUMBLE_VY,
  UPDRAFT_ACCEL,
  UPDRAFT_RISE,
  UPPER_IGNORE_SEC,
  VIEW_WIDTH,
  VISIBLE_AHEAD,
  WALL_HALF_W,
} from './constants';
import { getLevel } from './levels';
import { randomInt, seedFrom, shuffle } from './prng';
import { tallyEvent, tallyRide, tallyStart } from './stats';
import { THEME_IDS } from './themes';
import {
  addPowerBarrel,
  appendChunk,
  appendPrologue,
  beatAt,
  buildLevelTrack,
  createBuilder,
  ENDLESS_CHUNKS_PER_PARK,
  emptyTrack,
  endlessPower,
  groundSlopeAt,
  groundYAt,
  isBoostAt,
  nextEndlessChunk,
  pendulumBob,
  railSolid,
  railsAt,
  railY,
  segmentAt,
  shuffleParks,
} from './trackBuilder';
import type {
  Car,
  CheckpointSnapshot,
  Enemy,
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
  PowerUpId,
  Rail,
  Rival,
  RolePerks,
  StompTarget,
  Surface,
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
    dropBuffer: 0,
    jumpRising: false,
    upperIgnore: 0,
    ceilingIgnore: 0,
    boostTimer: 0,
    burstTimer: 0,
    invuln: 0,
    airTime: 0,
    handsUp: 0,
    cannonId: null,
    cannonHeld: 0,
    cannonIgnore: 0,
    cannonFlight: false,
    stompCombo: 0,
    updraftId: null,
  };
}

/**
 * Where a scripted ground runner (rivals, ground enemies, the snowball) sits at `x`: on the ground, or on a hop
 * arc over a gap (they never miss).
 */
function runnerY(track: Track, x: number, halfH: number): { y: number; angle: number } {
  const seg = segmentAt(track.segments, x);
  if (!seg) return { y: (groundYAt(track, track.length - 1) ?? 250) - halfH, angle: 0 };
  if (seg.kind !== 'gap')
    return { y: (groundYAt(track, x) ?? seg.y0) - halfH, angle: Math.atan(groundSlopeAt(track, x)) };
  const w = seg.x1 - seg.x0;
  const t = (x - seg.x0) / w;
  const height = Math.min(70, 18 + w * 0.3);
  const y = seg.y0 + (seg.y1 - seg.y0) * t - 4 * height * t * (1 - t);
  const slope = (seg.y1 - seg.y0) / w - (4 * height * (1 - 2 * t)) / w;
  return { y: y - halfH, angle: Math.atan(slope) * 0.6 };
}

function placeRival(track: Track, rival: Rival): void {
  const { y, angle } = runnerY(track, rival.x, CAR_HALF_H);
  rival.y = y;
  rival.angle = angle;
}

function makeRivals(state: GameState, pair: GameConfig['pair'], mode: GameConfig['rosterMode']): Rival[] {
  const pool = shuffle(
    state,
    friendIds(mode ?? 'classic').filter((id) => !pair.includes(id)),
  );
  const rivals: Rival[] = [];
  for (let index = 0; index < RIVAL_COUNT; index++) {
    // 5 pairs need 10 friends; the classic pool (7 left after your pair) repeats some faces.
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
  const rng = { rngState: seed };
  let track: Track;
  let endless: GameState['endless'] = null;
  if (level) {
    const box = config.boxFriend ? { friendId: config.boxFriend } : config.boxCoins ? 'coins' : undefined;
    track = buildLevelTrack(level, box);
  } else {
    track = emptyTrack();
    const b = createBuilder(null, ENDLESS_SPEED_START, track);
    appendPrologue(b);
    const parkOrder = shuffleParks(rng, THEME_IDS);
    track.themeZones.push({ x: track.startX, theme: parkOrder[0] });
    endless = {
      cursorX: b.x,
      cursorY: b.y,
      chunksBuilt: 0,
      nextId: b.nextId,
      lastChunk: null,
      milestone: 0,
      parkOrder,
      parkIndex: 0,
    };
  }
  const gimmick = level?.gimmick ?? null;
  const state: GameState = {
    mode: config.mode,
    level,
    theme: level?.theme ?? endless?.parkOrder[0] ?? 'boardwalk',
    gimmick,
    dark: gimmick === 'dark',
    flareTimer: 0,
    track,
    car: newCar(track, track.liftStartX),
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
    liftShort: false,
    phaseTime: 0,
    time: 0,
    tick: 0,
    checkpoint: null,
    rivals: [],
    rank: null,
    chase: null,
    power: null,
    snowball: null,
    boss: null,
    reticles: [],
    crates: [],
    beat: null,
    fxId: 0,
    endless,
    deaths: 0,
    foundFriend: null,
    calloutIndex: 0,
    crashX: null,
    result: null,
    rngState: rng.rngState,
    prevInput: IDLE_INPUT,
    events: [],
    runStats: config.trackStats === false ? null : {},
    askOnDeath: config.askOnDeath === true && config.mode === 'ride',
    lastFail: null,
  };
  if (state.runStats) tallyStart(state.runStats, config.pair[0], config.pair[1]);
  if (gimmick === 'race' || gimmick === 'switch_race') {
    state.rivals = makeRivals(state, config.pair, config.rosterMode);
    state.rank = computeRank(state);
  }
  if (gimmick === 'chase' && level) {
    state.chase = { villain: level.villain ?? 'yvolanda', timer: CHASE_START_SEC, villainX: 0, villainY: 0 };
    placeVillain(state);
  }
  if (gimmick === 'snowball') placeSnowball(state);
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
  if (state.runStats) tallyEvent(state.runStats, state.seats.front, event);
}

// ---------------------------------------------------------------------------------------------------------
// Queries the renderer, HUD and autopilot share
// ---------------------------------------------------------------------------------------------------------

/** The active front-seat perks (neutral with `equalStats`). */
export function activePerks(state: GameState): RolePerks {
  return riderPerks(state.seats.front, state.equalStats);
}

/** A flame vent's phase at ride time `time`. */
export function flamePhase(vent: FlameVent, time: number): FlamePhase {
  const t = (((time + vent.offset) % FLAME_CYCLE_SEC) + FLAME_CYCLE_SEC) % FLAME_CYCLE_SEC;
  if (t < FLAME_IDLE_SEC) return { phase: 'idle', remaining: FLAME_IDLE_SEC - t };
  if (t < FLAME_IDLE_SEC + FLAME_TELEGRAPH_SEC)
    return { phase: 'telegraph', remaining: FLAME_IDLE_SEC + FLAME_TELEGRAPH_SEC - t };
  return { phase: 'erupt', remaining: FLAME_CYCLE_SEC - t };
}

/** How long the current lift lasts: the long countdown lift, or the short one after a respawn. */
export function liftDuration(state: Pick<GameState, 'liftShort'>): number {
  return state.liftShort ? LIFT_SEC : LIFT_LONG_SEC;
}

/** Distance travelled in meters (Endless score). */
export function distanceMeters(state: GameState): number {
  const x = state.crashX ?? state.car.x;
  return Math.max(0, Math.floor((x - state.track.startX) / PX_PER_METER));
}

/** 0..1 progress to the finish arch (campaign rides). */
export function rideProgress(state: GameState): number {
  const { finishX, startX } = state.track;
  if (finishX === null) return 0;
  return Math.min(1, Math.max(0, (state.car.x - startX) / (finishX - startX)));
}

/** True while the power barrel `id` is active. */
export function hasPower(state: GameState, id: PowerUpId): boolean {
  return state.power?.id === id;
}

/** The current angle of a cannon (rotating cannons swing while the car is loaded; `held` = seconds loaded). */
export function cannonAngle(cannon: Track['cannons'][number], held: number): number {
  if (cannon.mode === 'auto') return cannon.angle;
  return cannon.angle + cannon.sweep * Math.sin((2 * Math.PI * held) / cannon.period);
}

function currentRail(state: GameState): Rail | undefined {
  return state.track.rails.find((rail) => rail.id === state.car.railId);
}

function computeRank(state: GameState): number {
  const ahead = state.rivals.filter((r) => r.finishTime !== null || r.x > state.car.x).length;
  return ahead + 1;
}

const approach = (value: number, target: number, step: number) =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);

// ---------------------------------------------------------------------------------------------------------
// The step
// ---------------------------------------------------------------------------------------------------------

/**
 * Advances the game one fixed 60 Hz step with the held `input`. Mutates `state` and queues events; does
 * nothing once the run is over. Pausing is the caller's job (just stop calling it). Slow-Mo runs the whole
 * world (car included) at ×`SLOW_MO_MULT`; power timers tick in real time.
 */
export function stepGame(state: GameState, input: InputFrame = IDLE_INPUT): GameState {
  const realDt = FIXED_DT;
  const prev = state.prevInput;
  const pressed = {
    jump: input.jump && !prev.jump,
    drop: input.drop && !prev.drop,
    swap: input.swap && !prev.swap,
  };
  state.prevInput = { ...input };
  state.tick++;
  state.phaseTime += realDt;
  updateParachute(state, realDt);

  switch (state.phase) {
    case 'over':
      return state;
    case 'finished':
      coast(state, realDt);
      return state;
    case 'lift':
      stepLift(state, realDt);
      return state;
    case 'crashed':
      stepCrash(state, realDt);
      return state;
    case 'down':
      return state;
    case 'respawn':
      if (state.phaseTime >= RESPAWN_SEC) setPhase(state, 'ride');
      return state;
    case 'ride':
      break;
  }
  const rideX = state.car.x;
  stepRide(state, input, pressed, realDt);
  if (state.runStats) tallyRide(state.runStats, state.seats, state.car.x - rideX);
  return state;
}

/** The `ride` phase of one step (everything moves and touches). */
function stepRide(
  state: GameState,
  input: InputFrame,
  pressed: { jump: boolean; drop: boolean; swap: boolean },
  realDt: number,
): void {
  updatePower(state, realDt);
  const dt = hasPower(state, 'slow_mo') ? realDt * SLOW_MO_MULT : realDt;
  state.time += dt;
  if (state.mode === 'endless') updateEndlessSpeed(state);
  const car = state.car;
  const perks = activePerks(state);
  car.invuln = Math.max(0, car.invuln - dt);
  car.boostTimer = Math.max(0, car.boostTimer - dt);
  car.burstTimer = Math.max(0, car.burstTimer - dt);
  car.upperIgnore = Math.max(0, car.upperIgnore - dt);
  car.ceilingIgnore = Math.max(0, car.ceilingIgnore - dt);
  car.cannonIgnore = Math.max(0, car.cannonIgnore - dt);
  car.handsUp = Math.max(0, car.handsUp - dt);
  state.flareTimer = Math.max(0, state.flareTimer - dt);
  state.seats.swapCooldown = Math.max(0, state.seats.swapCooldown - dt);

  if (pressed.swap) trySwap(state);
  if (pressed.jump) car.jumpBuffer = JUMP_BUFFER_SEC;
  else car.jumpBuffer = Math.max(0, car.jumpBuffer - dt);
  if (pressed.drop) car.dropBuffer = DROP_BUFFER_SEC;
  else car.dropBuffer = Math.max(0, car.dropBuffer - dt);

  const prevBottom = car.y + CAR_HALF_H;
  const prevX = car.x;
  const prevY = car.y;
  moveCar(state, input, perks, dt);
  if (state.phase !== 'ride') return;
  announceCallouts(state);

  updateBeat(state);
  updateCrumbles(state);
  const prevVents = state.track.vents.map((vent) => flamePhase(vent, state.time - dt).phase);
  announceVents(state, prevVents);
  updateBarrels(state, dt);
  updateEnemies(state, dt);
  updateRaid(state, dt);
  touchPickups(state, perks, dt, car.x - prevX, car.y - prevY);
  touchGates(state);
  touchBarrels(state, perks);
  if (state.phase !== 'ride') return;
  touchEnemies(state, perks, input, prevBottom);
  if (state.phase !== 'ride') return;
  touchCrates(state, perks, input, prevBottom);
  if (state.phase !== 'ride') return;
  touchWalls(state);
  if (state.phase !== 'ride') return;
  touchVents(state);
  if (state.phase !== 'ride') return;
  touchPendulums(state);
  if (state.phase !== 'ride') return;
  updateRivals(state, dt, perks);
  updateChase(state, dt);
  if (state.phase !== 'ride') return;
  updateSnowball(state, dt);
  if (state.phase !== 'ride') return;

  if (car.y - CAR_HALF_H > state.track.deathY) {
    fail(state, 'pit');
    return;
  }
  if (state.track.checkpointX !== null && !state.checkpoint && car.x >= state.track.checkpointX) {
    takeSnapshot(state);
    emit(state, { type: 'checkpoint', x: state.track.checkpointX });
  }
  if (state.track.finishX !== null && car.x >= state.track.finishX) {
    finish(state);
    return;
  }
  if (state.mode === 'endless') {
    const meters = distanceMeters(state);
    const endless = state.endless;
    if (endless && meters >= endless.milestone + 100) {
      endless.milestone = Math.floor(meters / 100) * 100;
      emit(state, { type: 'milestone', meters: endless.milestone });
    }
    updateThemeZone(state);
    streamEndless(state);
  }
}

function setPhase(state: GameState, phase: GameState['phase']): void {
  state.phase = phase;
  state.phaseTime = 0;
}

/**
 * The chain lift: the long one counts down 3-2-1-GO! (GO! on the last step); rivals and every hazard wait
 * until the ride phase begins.
 */
function stepLift(state: GameState, dt: number): void {
  const car = state.car;
  const before = Math.floor((state.phaseTime - dt) / LIFT_CLACK_SEC);
  if (Math.floor(state.phaseTime / LIFT_CLACK_SEC) > before) emit(state, { type: 'liftClack' });
  const duration = liftDuration(state);
  const speed = state.liftShort ? LIFT_SPEED : LIFT_LONG_SPEED;
  const start = state.liftShort ? state.track.startX : state.track.liftStartX;
  const done = state.phaseTime >= duration - 1e-6;
  car.speed = speed;
  car.x = done ? state.track.liftEndX : start + speed * state.phaseTime;
  followGround(state, car);
  if (!state.liftShort) {
    for (const [fraction, value] of COUNTDOWN_MARKS) {
      const mark = fraction * duration - 1e-6;
      if (state.phaseTime - dt < mark && state.phaseTime >= mark) emit(state, { type: 'countdown', value });
    }
  }
  if (done) {
    setPhase(state, 'ride');
    car.handsUp = 1.2;
    emit(state, { type: 'liftDone' });
    if (state.snowball) {
      placeSnowball(state);
      emit(state, { type: 'snowball', phase: 'start', x: state.snowball.x, y: state.snowball.y });
    }
  }
}

/** After the finish arch the car rolls on hands-up; rivals keep going. */
function coast(state: GameState, dt: number): void {
  const car = state.car;
  if (car.surface === 'air' || car.surface === 'cannon') {
    car.surface = 'air';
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

/** Tutorial prompts fire once each as the car passes their markers. */
function announceCallouts(state: GameState): void {
  const callouts = state.track.callouts;
  while (state.calloutIndex < callouts.length && state.car.x >= callouts[state.calloutIndex].x) {
    emit(state, { type: 'callout', id: callouts[state.calloutIndex].id });
    state.calloutIndex++;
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
// Power barrels and the beat clock
// ---------------------------------------------------------------------------------------------------------

function startPower(state: GameState, id: PowerUpId, x: number, y: number): void {
  if (state.power) emit(state, { type: 'powerEnd', power: state.power.id });
  const duration = POWER_SEC[id];
  state.power = { id, timer: duration, duration };
  emit(state, { type: 'powerStart', power: id, duration, x, y });
}

function updatePower(state: GameState, realDt: number): void {
  const power = state.power;
  if (!power) return;
  power.timer -= realDt;
  if (power.timer <= 0) {
    state.power = null;
    emit(state, { type: 'powerEnd', power: power.id });
  }
}

/**
 * Where the beat-flip clock (`state.time`) is, for music locked to it. It counts in through the lift and the
 * respawn (negative = seconds until the ride clock starts or resumes) and is null while a crash or a fall
 * holds the ride clock still.
 */
export function beatClock(state: GameState): number | null {
  switch (state.phase) {
    case 'ride':
      return state.time;
    case 'lift':
      return state.time - Math.max(0, liftDuration(state) - state.phaseTime);
    case 'respawn':
      return state.time - Math.max(0, RESPAWN_SEC - state.phaseTime);
    default:
      return null;
  }
}

/** Runs the beat clock while beat-flip rails are near (always on `beat_flip` rides) and emits each beat. */
function updateBeat(state: GameState): void {
  const car = state.car;
  const near =
    state.gimmick === 'beat_flip' ||
    state.track.rails.some((r) => r.beat && r.x1 > car.x - 200 && r.x0 < car.x + VISIBLE_AHEAD + 120);
  if (!near) {
    state.beat = null;
    return;
  }
  const next = beatAt(state.time);
  const prev = state.beat;
  if (!prev || prev.beat !== next.beat || prev.bar !== next.bar) {
    state.beat = next;
    emit(state, { type: 'beat', beat: next.beat, bar: next.bar, solid: next.solid });
  }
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
  if (hasPower(state, 'nitro')) speed *= NITRO_MULT;
  if (car.surface === 'upper' && currentRail(state)?.fast) speed *= FAST_RAIL_MULT;
  speed *= 1 + SLOPE_SPEED_FACTOR * Math.sin(Math.atan(slope));
  return speed;
}

function jumpVelocity(perks: RolePerks): number {
  return JUMP_VELOCITY * Math.sqrt(perks.jumpPeakMult);
}

function bounceVelocity(perks: RolePerks, peak = 1): number {
  return BOUNCE_VELOCITY * Math.sqrt(perks.bouncePeakMult * peak);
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

function moveCar(state: GameState, input: InputFrame, perks: RolePerks, dt: number): void {
  const car = state.car;
  const track = state.track;
  if (car.surface === 'cannon') {
    updateCannon(state, dt);
    return;
  }
  const onRails = car.surface !== 'air';

  // Speed only changes while the wheels are on a rail.
  if (onRails) {
    const slope = car.surface === 'ground' ? groundSlopeAt(track, car.x) : 0;
    const target = targetSpeed(state, input.lean, perks, slope);
    const step = SPEED_ACCEL * dt;
    car.speed =
      car.speed < target ? Math.min(target, car.speed + step) : Math.max(target, car.speed - step * 1.5);
  }

  // Drop (buffered): release the ceiling or fall through an upper rail.
  if (car.dropBuffer > 0 && car.surface === 'ceiling') {
    car.dropBuffer = 0;
    car.surface = 'air';
    car.railId = null;
    car.inverted = false;
    car.vy = 40;
    car.ceilingIgnore = CEILING_IGNORE_SEC;
    emit(state, { type: 'ceilingDrop', x: car.x, y: car.y });
  } else if (car.dropBuffer > 0 && car.surface === 'upper') {
    car.dropBuffer = 0;
    launch(state, DROP_SNAP_VY);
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

  if (car.surface === 'air') moveAirborne(state, input, dt);
  else moveOnRail(state, perks, dt);

  // Boost strips under the wheels.
  if (car.surface === 'ground' && isBoostAt(track, car.x)) {
    if (car.boostTimer <= 0) emit(state, { type: 'boost', x: car.x, y: car.y });
    car.boostTimer = BOOST_PAD_SEC;
    car.speed = Math.max(car.speed, state.baseSpeed * BOOST_PAD_MULT);
  }

  // Barrel Cannons load the car when it touches the mouth.
  if (car.cannonIgnore <= 0 && (car.surface as Surface) !== 'cannon') {
    for (const cannon of track.cannons) {
      if (Math.abs(cannon.x - car.x) > CANNON_RADIUS || Math.abs(cannon.y - car.y) > CANNON_RADIUS) continue;
      car.surface = 'cannon';
      car.cannonId = cannon.id;
      car.cannonHeld = 0;
      car.railId = null;
      car.inverted = false;
      car.x = cannon.x;
      car.y = cannon.y;
      car.vy = 0;
      car.speed = 0;
      car.jumpBuffer = 0;
      car.jumpRising = false;
      car.updraftId = null;
      emit(state, { type: 'cannonEnter', cannonId: cannon.id, x: cannon.x, y: cannon.y });
      break;
    }
  }
}

/** Loaded in a Barrel Cannon: auto cannons fire on their own, rotating ones fire on a Jump press. */
function updateCannon(state: GameState, dt: number): void {
  const car = state.car;
  const cannon = state.track.cannons.find((c) => c.id === car.cannonId);
  if (!cannon) {
    car.surface = 'air';
    car.cannonId = null;
    return;
  }
  car.cannonHeld += dt;
  car.x = cannon.x;
  car.y = cannon.y;
  const angle = cannonAngle(cannon, car.cannonHeld);
  car.angle = angle;
  const fire =
    cannon.mode === 'auto'
      ? car.cannonHeld >= CANNON_AUTO_SEC
      : (car.jumpBuffer > 0 && car.cannonHeld >= 0.1) || car.cannonHeld >= CANNON_ROTATE_MAX_SEC;
  if (!fire) return;
  launch(state, cannon.power * Math.sin(angle));
  car.speed = cannon.power * Math.cos(angle);
  car.cannonId = null;
  car.cannonIgnore = CANNON_IGNORE_SEC;
  car.cannonFlight = true;
  car.jumpRising = false;
  car.handsUp = 0.8;
  emit(state, { type: 'cannonFire', cannonId: cannon.id, x: cannon.x, y: cannon.y, angle });
}

/** The rail that carries on from `rail`'s end (same kind, touching end-to-start at the same height). */
function connectedRail(state: GameState, rail: Rail): Rail | undefined {
  const endY = railY(rail, rail.x1, state.time);
  return state.track.rails.find(
    (r) =>
      r !== rail &&
      r.kind === rail.kind &&
      Math.abs(r.x0 - rail.x1) <= 2 &&
      Math.abs(railY(r, r.x0, state.time) - endY) <= 3 &&
      railSolid(r, state.time),
  );
}

function moveOnRail(state: GameState, perks: RolePerks, dt: number): void {
  const car = state.car;
  const track = state.track;
  const nextX = car.x + car.speed * dt;

  if (car.surface === 'ceiling' || car.surface === 'upper') {
    let rail = currentRail(state);
    if (rail && nextX > rail.x1) {
      const next = connectedRail(state, rail);
      if (next) {
        rail = next;
        car.railId = next.id;
      }
    }
    if (!rail || nextX > rail.x1 || !railSolid(rail, state.time)) {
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
        // A rail that just turned ghost drops the car straight through it.
        if (rail && nextX <= rail.x1) car.upperIgnore = 0.08;
      }
      return;
    }
    car.x = nextX;
    const y = railY(rail, car.x, state.time);
    car.y = car.surface === 'ceiling' ? y + CAR_HALF_H : y - CAR_HALF_H;
    car.angle = Math.atan((rail.y1 - rail.y0) / Math.max(1, rail.x1 - rail.x0));
    return;
  }

  // Main ground.
  const prevX = car.x;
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

  // A junction flipped up lifts the car onto its fast rail.
  for (const sw of track.switches) {
    if (!sw.up || prevX >= sw.x || car.x < sw.x) continue;
    const rail = track.rails.find((r) => r.id === sw.railId);
    if (!rail) continue;
    car.surface = 'upper';
    car.railId = rail.id;
    car.y = railY(rail, car.x, state.time) - CAR_HALF_H;
    emit(state, { type: 'upperLand', x: car.x, y: car.y + CAR_HALF_H });
    break;
  }
}

function moveAirborne(state: GameState, input: InputFrame, dt: number): void {
  const car = state.car;
  const track = state.track;
  car.coyote = Math.max(0, car.coyote - dt);
  car.airTime += dt;
  if (car.airTime > 0.45 && car.vy > 0) car.handsUp = Math.max(car.handsUp, 0.3);
  const prevX = car.x;
  const prevY = car.y;
  const balloon = hasPower(state, 'balloon');
  const gravity = GRAVITY * (balloon ? BALLOON_GRAVITY_MULT : 1);
  const maxFall = MAX_FALL_SPEED * (balloon ? BALLOON_FALL_MULT : 1);

  // Updraft columns: holding Jump rises toward the top and hovers there; releasing lets the car dive.
  const updraft = input.jump
    ? track.updrafts.find((u) => car.x >= u.x0 && car.x <= u.x1 && car.y <= u.bottom)
    : undefined;
  if (updraft) {
    if (car.updraftId !== updraft.id)
      emit(state, { type: 'updraft', updraftId: updraft.id, x: car.x, y: car.y });
    car.updraftId = updraft.id;
    car.jumpRising = false;
    const target = car.y > updraft.top ? UPDRAFT_RISE : 20;
    car.vy = approach(car.vy, target, UPDRAFT_ACCEL * dt);
  } else {
    car.updraftId = null;
    car.vy = Math.min(maxFall, car.vy + gravity * dt);
  }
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
        car.updraftId = null;
        car.cannonFlight = false;
        car.y = ry + CAR_HALF_H;
        car.handsUp = 0.6;
        emit(state, { type: 'ceilingLatch', x: car.x, y: ry });
        return;
      }
    }
  }

  const prevBottom = prevY + CAR_HALF_H;
  const bottom = car.y + CAR_HALF_H;

  // One-way upper rails catch a falling car from above (a rising piston can scoop it up, too).
  if (car.upperIgnore <= 0) {
    for (const rail of railsAt(track, car.x, 'upper')) {
      if (!railSolid(rail, state.time)) continue;
      const ry = railY(rail, car.x, state.time);
      const prevRy = railY(rail, prevX, state.time - dt);
      if (car.vy < 0 && ry >= prevRy) continue;
      if (prevBottom <= prevRy + 2 && bottom >= ry) {
        land(state, 'upper', ry, rail.id);
        emit(state, { type: 'upperLand', x: car.x, y: ry });
        return;
      }
    }
  }

  if (car.vy < 0) return;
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
  car.stompCombo = 0;
  car.updraftId = null;
  car.cannonFlight = false;
  emit(state, { type: 'land', x: car.x, y: surfaceY, hard });
}

// ---------------------------------------------------------------------------------------------------------
// Pickups, hazards and the buddy system
// ---------------------------------------------------------------------------------------------------------

function overlapsPoint(car: Car, x: number, y: number, reach: number): boolean {
  return Math.abs(x - car.x) <= CAR_HALF_W + reach && Math.abs(y - car.y) <= CAR_HALF_H + reach;
}

/** Car hazard box vs a centered box. */
function hitsBox(car: Car, x: number, y: number, halfW: number, halfH: number): boolean {
  return (
    Math.abs(x - car.x) < CAR_HALF_W + halfW - HAZARD_INSET &&
    Math.abs(y - car.y) < CAR_HALF_H + halfH - HAZARD_INSET
  );
}

/**
 * Collects whatever the car touches. Coins inside the magnet reach (Magnet barrel, Glamour bonus) don't vanish:
 * they fly to the car (carried along with it, plus an accelerating pull) and are collected on contact.
 * `carryX`/`carryY` is how far the car moved this step.
 */
function touchPickups(state: GameState, perks: RolePerks, dt: number, carryX: number, carryY: number): void {
  const car = state.car;
  const track = state.track;
  const magnet = hasPower(state, 'magnet') ? MAGNET_REACH : 0;
  let expired = false;
  for (const p of track.pickups) {
    if (p.kind === 'coin' && p.popped && !p.taken && (p.expiresAt ?? 0) <= state.time) {
      p.taken = true;
      expired = true;
      continue;
    }
    if (p.taken || Math.abs(p.x - car.x) > 160) continue;
    const good =
      !(p.kind === 'chase' && p.sign < 0) &&
      !(p.kind === 'switch' && p.action === 'close') &&
      !(p.kind === 'arrow' && p.dir === 'down');
    const base =
      p.kind === 'coin' || p.kind === 'letter' || p.kind === 'golden'
        ? PICKUP_RADIUS
        : p.kind === 'mystery'
          ? MYSTERY_BOX_HALF
          : BARREL_RADIUS;
    let reach = good ? base + perks.magnetBonus : base - 2;
    if (p.kind === 'coin') {
      reach += magnet;
      if (p.popped && perks.magnetBonus > 0) reach += GLAMOUR_POPPED_REACH;
      if (p.pull === undefined && reach > base && overlapsPoint(car, p.x, p.y, reach)) {
        p.homeX ??= p.x;
        p.homeY ??= p.y;
        p.pull = MAGNET_PULL_START;
      }
      if (p.pull !== undefined) {
        p.x += carryX;
        p.y += carryY;
        const dx = car.x - p.x;
        const dy = car.y - p.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.min(dist, p.pull * dt);
        if (dist > 0) {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
        p.pull += MAGNET_PULL_ACCEL * dt;
      }
      reach = base;
    }
    if (!overlapsPoint(car, p.x, p.y, reach)) continue;
    p.taken = true;
    if (p.kind === 'coin' && p.popped) expired = true;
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
        const gate = track.gates.find((g) => g.id === p.gateId);
        if (!gate || gate.smashed) break;
        const open = p.action === 'open';
        if (gate.open !== open) {
          gate.open = open;
          emit(state, open ? { type: 'gateOpen', gateId: gate.id } : { type: 'gateClose', gateId: gate.id });
        }
        break;
      }
      case 'power':
        startPower(state, p.power, p.x, p.y);
        break;
      case 'flare':
        state.flareTimer = FLARE_SEC;
        emit(state, { type: 'flare', x: p.x, y: p.y });
        break;
      case 'plunger': {
        const wall = track.walls.find((w) => w.id === p.wallId);
        if (wall && !wall.broken) {
          wall.broken = true;
          emit(state, { type: 'tntBlast', wallId: wall.id, x: wall.x, y: wall.y - wall.height / 2 });
        }
        break;
      }
      case 'mystery':
        state.foundFriend = p.friendId;
        emit(state, { type: 'boxBreak', friendId: p.friendId, x: p.x, y: p.y });
        break;
      case 'arrow': {
        const sw = track.switches.find((s) => s.id === p.switchId);
        const up = p.dir === 'up';
        if (sw && sw.up !== up) {
          sw.up = up;
          emit(state, { type: 'switchFlip', switchId: sw.id, up });
        }
        break;
      }
    }
  }
  if (expired) track.pickups = track.pickups.filter((p) => !(p.kind === 'coin' && p.popped && p.taken));
}

/** Coins popping out of a stomp/smash: laid along the car's bounce path so the bounce sweeps them up. */
function popCoins(
  state: GameState,
  count: number,
  fromX: number,
  fromY: number,
  vx: number,
  vy: number,
): void {
  const g = GRAVITY * (hasPower(state, 'balloon') ? BALLOON_GRAVITY_MULT : 1);
  for (let k = 0; k < count; k++) {
    const t = 0.06 + 0.06 * k;
    state.track.pickups.push({
      kind: 'coin',
      id: -++state.fxId,
      x: fromX + vx * t,
      y: fromY + vy * t + 0.5 * g * t * t,
      taken: false,
      popped: true,
      expiresAt: state.time + POPPED_COIN_SEC,
    });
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

/**
 * Applies a hit; returns false while invulnerable (post-hit blink or the Glitter Mug). Shield first, then the
 * front rider bails out, then a crash.
 */
function hitCar(state: GameState, cause: HitCause): boolean {
  const car = state.car;
  if (car.invuln > 0 || hasPower(state, 'glitter_mug')) return false;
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
    state.parachute = { riderId: bailed, ...frontSeatPoint(car), age: 0 };
    emit(state, { type: 'buddyLost', riderId: bailed, x: car.x, y: car.y });
    return true;
  }
  fail(state, 'crash');
  return true;
}

/** Where the driver sits in world space (the car tilts with the track and flips under ceiling rails). */
export function frontSeatPoint(car: Pick<Car, 'x' | 'y' | 'angle' | 'inverted'>): { x: number; y: number } {
  const sx = CAR_SEATS.front.x;
  const sy = car.inverted ? -CAR_SEATS.front.y : CAR_SEATS.front.y;
  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  return { x: car.x + sx * cos - sy * sin, y: car.y + sx * sin + sy * cos };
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

/** A plain bounce off a barrel, rival or crate (no hold bonus). */
function stomp(state: GameState, perks: RolePerks, target: StompTarget, x: number, y: number): void {
  const car = state.car;
  car.vy = bounceVelocity(perks);
  car.jumpRising = false;
  car.burstTimer = perks.stompBurstSec;
  car.handsUp = 0.5;
  emit(state, { type: 'stomp', target, x, y, combo: car.stompCombo, coins: 0, high: false });
}

function touchBarrels(state: GameState, perks: RolePerks): void {
  const car = state.car;
  const glitter = hasPower(state, 'glitter_mug');
  for (const barrel of state.track.barrels) {
    if (barrel.done || !barrel.active) continue;
    if (Math.abs(barrel.x - car.x) > CAR_HALF_W + BARREL_RADIUS - HAZARD_INSET) continue;
    if (Math.abs(barrel.y - car.y) > CAR_HALF_H + BARREL_RADIUS - HAZARD_INSET) continue;
    barrel.done = true;
    if (car.surface === 'air' && car.vy > 0 && car.y < barrel.y - BARREL_RADIUS / 2) {
      stomp(state, perks, 'barrel', barrel.x, barrel.y);
    } else if (perks.smashesBarrels || glitter) {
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
      emit(state, {
        type: 'stomp',
        target: 'bumper',
        x: bumper.x,
        y: top,
        combo: car.stompCombo,
        coins: 0,
        high: false,
      });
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

function touchPendulums(state: GameState): void {
  const car = state.car;
  for (const p of state.track.pendulums) {
    if (Math.abs(p.pivotX - car.x) > p.length + p.radius + CAR_HALF_W) continue;
    const bob = pendulumBob(p, state.time);
    const dx = Math.max(Math.abs(bob.x - car.x) - (CAR_HALF_W - HAZARD_INSET), 0);
    const dy = Math.max(Math.abs(bob.y - car.y) - (CAR_HALF_H - HAZARD_INSET), 0);
    if (dx * dx + dy * dy >= p.radius * p.radius) continue;
    hitCar(state, 'pendulum');
    if (state.phase !== 'ride') return;
  }
}

/** Lane walls: barricades and glass break on impact (smashed for free with a boost / Nitro / Glitter). */
function touchWalls(state: GameState): void {
  const car = state.car;
  const nitro = hasPower(state, 'nitro');
  const glitter = hasPower(state, 'glitter_mug');
  for (const wall of state.track.walls) {
    if (wall.broken || Math.abs(wall.x - car.x) > CAR_HALF_W + WALL_HALF_W) continue;
    if (!hitsBox(car, wall.x, wall.y - wall.height / 2, WALL_HALF_W, wall.height / 2)) continue;
    wall.broken = true;
    const center = { x: wall.x, y: wall.y - wall.height / 2 };
    if (wall.kind === 'glass') {
      emit(state, { type: 'glassSmash', wallId: wall.id, ...center });
      if (car.boostTimer > 0 || nitro || glitter) continue;
      hitCar(state, 'glass');
    } else {
      emit(state, { type: 'barricadeSmash', wallId: wall.id, ...center });
      if ((wall.kind === 'barricade' && nitro) || glitter) continue;
      hitCar(state, wall.kind === 'boulder' ? 'boulder' : 'barricade');
    }
    if (state.phase !== 'ride') return;
  }
}

function updateCrumbles(state: GameState): void {
  const car = state.car;
  const track = state.track;
  for (const c of track.crumbles) {
    if (c.fallen) continue;
    if (c.touchedAt === null) {
      if (car.surface === 'ground' && car.x + CAR_HALF_W > c.x0 && car.x - CAR_HALF_W < c.x1) {
        c.touchedAt = state.time;
        emit(state, { type: 'crumble', crumbleId: c.id, x: (c.x0 + c.x1) / 2, phase: 'shake' });
      }
      continue;
    }
    if (state.time - c.touchedAt < CRUMBLE_DELAY_SEC) continue;
    c.fallen = true;
    setCrumbleSegment(track, c.id, 'gap');
    emit(state, { type: 'crumble', crumbleId: c.id, x: (c.x0 + c.x1) / 2, phase: 'fall' });
  }
}

/** Swaps a crumble piece between solid and fallen (segments are replaced, never mutated). */
function setCrumbleSegment(track: Track, crumbleId: number, kind: 'gap' | 'flat'): void {
  const index = track.segments.findIndex((s) => s.crumbleId === crumbleId);
  if (index >= 0 && track.segments[index].kind !== kind)
    track.segments[index] = { ...track.segments[index], kind };
}

// ---------------------------------------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------------------------------------

function updateEnemies(state: GameState, dt: number): void {
  const car = state.car;
  const track = state.track;
  const wakeX = car.x - CAMERA_LEAD_X + VIEW_WIDTH + ENEMY_WAKE_MARGIN;
  for (const e of track.enemies) {
    if (e.defeated) {
      const tumble = e.tumble;
      if (tumble) {
        tumble.age += dt;
        tumble.vy += GRAVITY * dt;
        e.x += tumble.vx * dt;
        e.y += tumble.vy * dt;
        tumble.spin += 9 * dt;
        if (tumble.age > TUMBLE_SEC) e.tumble = null;
      }
      continue;
    }
    if (!e.activated) {
      if (e.baseX > wakeX) continue;
      e.activated = true;
      emit(state, { type: 'enemyWake', enemyId: e.id, kind: e.kind });
    }
    if (e.x < car.x - 500) continue;
    e.x += state.baseSpeed * e.speedFactor * dt;
    if (e.kind === 'drifter') {
      e.y = e.baseY + DRIFTER_BOB * Math.sin((2 * Math.PI * state.time) / DRIFTER_BOB_SEC + e.id);
      e.angle = 0;
    } else moveEnemyBody(state, e, dt);
    if (e.y - ENEMY_HALF_H > track.deathY) {
      e.defeated = true;
      e.tumble = null;
      continue;
    }
    if (e.kind === 'tosser' && e.tosses < TOSS_MAX && e.x > car.x + 60) {
      e.tossTimer -= dt;
      if (e.tossTimer <= 0) {
        e.tossTimer = TOSS_SEC;
        e.tosses++;
        const gy = groundYAt(track, e.x - 14);
        if (gy !== null) {
          track.barrels.push({
            id: -++state.fxId,
            spawnX: e.x - 14,
            x: e.x - 14,
            y: gy - BARREL_RADIUS,
            spin: 0,
            active: true,
            done: false,
            tossed: true,
          });
          emit(state, { type: 'toss', enemyId: e.id, x: e.x, y: e.y });
        }
      }
    }
  }
}

/** Ground runners hop every gap on a scripted arc; upper-lane enemies ride their rail and fall off its end. */
function moveEnemyBody(state: GameState, e: Enemy, dt: number): void {
  const track = state.track;
  if (e.lane === 'ground') {
    const { y, angle } = runnerY(track, e.x, ENEMY_HALF_H);
    e.y = y;
    e.angle = angle;
    return;
  }
  const bottom = e.y + ENEMY_HALF_H;
  if (!e.airborne) {
    const rail = railsAt(track, e.x, 'upper').find(
      (r) => railSolid(r, state.time) && Math.abs(railY(r, e.x, state.time) - bottom) <= 6,
    );
    if (rail) {
      e.y = railY(rail, e.x, state.time) - ENEMY_HALF_H;
      e.angle = Math.atan((rail.y1 - rail.y0) / Math.max(1, rail.x1 - rail.x0));
      return;
    }
    e.airborne = true;
    e.vy = 0;
  }
  e.vy = Math.min(MAX_FALL_SPEED, e.vy + GRAVITY * dt);
  e.y += e.vy * dt;
  const newBottom = e.y + ENEMY_HALF_H;
  const gy = groundYAt(track, e.x);
  if (gy !== null && newBottom >= gy && newBottom - gy <= Math.max(LAND_TOLERANCE, e.vy * dt + 2)) {
    e.lane = 'ground';
    e.airborne = false;
    e.vy = 0;
    e.y = gy - ENEMY_HALF_H;
  }
}

function defeatEnemy(e: Enemy): void {
  e.defeated = true;
  e.tumble = { vx: TUMBLE_VX, vy: TUMBLE_VY, spin: 0, age: 0 };
}

/**
 * Mid-air stomps (falling or barely rising, coming from above the enemy's center) bounce the car — higher
 * with Jump held — pop combo coins and send the enemy tumbling. Spiky ones always hurt; the Glitter Mug smashes
 * anything it touches.
 */
function touchEnemies(state: GameState, perks: RolePerks, input: InputFrame, prevBottom: number): void {
  const car = state.car;
  const glitter = hasPower(state, 'glitter_mug');
  for (const e of state.track.enemies) {
    if (e.defeated || !e.activated) continue;
    if (Math.abs(e.x - car.x) > CAR_HALF_W + ENEMY_HALF_W) continue;
    const stompable =
      e.kind !== 'spiky' &&
      car.surface === 'air' &&
      car.vy >= STOMP_MIN_VY &&
      prevBottom <= e.y + 2 &&
      Math.abs(e.x - car.x) < CAR_HALF_W + ENEMY_HALF_W &&
      Math.abs(e.y - car.y) < CAR_HALF_H + ENEMY_HALF_H;
    if (stompable) {
      stompEnemy(state, perks, input, e);
      continue;
    }
    if (!hitsBox(car, e.x, e.y, ENEMY_HALF_W, ENEMY_HALF_H)) continue;
    if (glitter) {
      defeatEnemy(e);
      popCoins(state, GLITTER_SMASH_COINS, e.x, e.y - 14, car.speed, -60);
      emit(state, { type: 'enemySmash', enemyId: e.id, kind: e.kind, x: e.x, y: e.y });
      continue;
    }
    hitCar(state, e.kind === 'spiky' ? 'spiky' : 'enemy');
    if (state.phase !== 'ride') return;
  }
}

/** Bounce + combo coins shared by enemy and crate stomps; returns the combo index and coins popped. */
function comboBounce(
  state: GameState,
  perks: RolePerks,
  input: InputFrame,
  peak: number,
): { combo: number; coins: number; high: boolean } {
  const car = state.car;
  const combo = car.stompCombo;
  car.stompCombo++;
  const coins = STOMP_COINS;
  const high = input.jump;
  car.vy = bounceVelocity(perks, peak * (high ? HIGH_BOUNCE_MULT : LOW_BOUNCE_MULT));
  car.jumpRising = false;
  car.burstTimer = perks.stompBurstSec;
  car.handsUp = 0.5;
  popCoins(state, coins, car.x + 6, car.y, car.speed, car.vy);
  return { combo, coins, high };
}

function stompEnemy(state: GameState, perks: RolePerks, input: InputFrame, e: Enemy): void {
  const car = state.car;
  car.y = Math.min(car.y, e.y - ENEMY_HALF_H - CAR_HALF_H + 2);
  const peak = e.kind === 'spring_cruiser' ? SPRING_BOUNCE_PEAK : 1;
  const { combo, coins, high } = comboBounce(state, perks, input, peak);
  defeatEnemy(e);
  if (e.kind === 'spring_cruiser') car.vy = safeSpringVy(state, car.vy);
  emit(state, {
    type: 'stomp',
    target: 'enemy',
    x: e.x,
    y: e.y - ENEMY_HALF_H,
    combo,
    coins,
    high,
    enemy: e.kind,
  });
}

/**
 * Where a launch at `vy` from the car's spot comes down (speed is constant in the air), and how many seconds
 * of riding it leaves to react before the next gap (or before a critter walking into that run-up, which also
 * needs room to be hopped); `-1` when it comes down in a pit.
 */
function springLandingSlack(state: GameState, vy: number): number {
  const car = state.car;
  const track = state.track;
  const balloon = hasPower(state, 'balloon');
  const gravity = GRAVITY * (balloon ? BALLOON_GRAVITY_MULT : 1);
  const maxFall = MAX_FALL_SPEED * (balloon ? BALLOON_FALL_MULT : 1);
  let x = car.x;
  let y = car.y;
  let v = vy;
  let t = 0;
  while (y - CAR_HALF_H < track.deathY && t < 6) {
    const prevBottom = y + CAR_HALF_H;
    v = Math.min(maxFall, v + gravity * FIXED_DT);
    x += car.speed * FIXED_DT;
    y += v * FIXED_DT;
    t += FIXED_DT;
    if (springFlightHurts(state, x, y, prevBottom, v, t)) return -1;
    if (v <= 0) continue;
    const bottom = y + CAR_HALF_H;
    for (const rail of railsAt(track, x, 'upper')) {
      if (!railSolid(rail, state.time + t)) continue;
      const ry = railY(rail, x, state.time + t);
      if (prevBottom <= ry + 2 && bottom >= ry) return SPRING_RUNWAY_SEC;
    }
    const gy = groundYAt(track, x);
    if (gy === null || bottom < gy) continue;
    if (prevBottom > gy + LAND_TOLERANCE) return -1;
    const speed = Math.max(1, car.speed);
    let runway = 0;
    while (runway < speed * 4 && groundYAt(track, x + runway + 4) !== null) runway += 4;
    // A critter walking into the run-up must be hopped first: react, jump it, react again before the lip.
    const hop = (speed * 2 * -JUMP_VELOCITY) / GRAVITY;
    let catchSec = Number.POSITIVE_INFINITY;
    for (const e of track.enemies) {
      if (e.defeated || e.lane !== 'ground' || e.kind === 'drifter') continue;
      const walk = state.baseSpeed * e.speedFactor;
      const ahead = e.x + walk * t - x - ENEMY_HALF_W - CAR_HALF_W;
      if (ahead < -ENEMY_HALF_W || speed <= walk) continue;
      const sec = Math.max(0, ahead) / (speed - walk);
      if (sec * speed < runway) catchSec = Math.min(catchSec, sec);
    }
    const extra = Number.isFinite(catchSec) ? hop + speed * SPRING_RUNWAY_SEC : 0;
    const slack = Math.min((runway - extra) / speed, catchSec);
    return slack;
  }
  return -1;
}

/** Would the car at (`x`, `y`), `t` s into a spring flight, run into a walking critter (spikies always hurt)? */
function springFlightHurts(
  state: GameState,
  x: number,
  y: number,
  prevBottom: number,
  vy: number,
  t: number,
): boolean {
  for (const e of state.track.enemies) {
    if (e.defeated || e.lane !== 'ground' || e.kind === 'drifter') continue;
    const ex = e.x + state.baseSpeed * e.speedFactor * t;
    if (Math.abs(ex - x) >= CAR_HALF_W + ENEMY_HALF_W - HAZARD_INSET) continue;
    const gy = groundYAt(state.track, ex);
    if (gy === null) continue;
    const ey = gy - ENEMY_HALF_H;
    if (Math.abs(ey - y) >= CAR_HALF_H + ENEMY_HALF_H - HAZARD_INSET) continue;
    if (e.kind === 'spiky' || vy < STOMP_MIN_VY || prevBottom > ey + 2) return true;
  }
  return false;
}

/**
 * Spring stomps never strand the car: keep the bounce the player chose unless it comes down in a pit or too
 * close to the next gap or critter to react, then take the nearest launch strength that leaves room.
 */
function safeSpringVy(state: GameState, vy: number): number {
  let best = vy;
  let bestSlack = Number.NEGATIVE_INFINITY;
  for (const scale of SPRING_SAFE_SCALES) {
    const slack = springLandingSlack(state, vy * scale);
    if (slack >= SPRING_RUNWAY_SEC) return vy * scale;
    if (slack > bestSlack) {
      bestSlack = slack;
      best = vy * scale;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------------
// Boss air raid
// ---------------------------------------------------------------------------------------------------------

function updateRaid(state: GameState, dt: number): void {
  const car = state.car;
  const track = state.track;
  const zone = track.raidZones.find((z) => car.x >= z.x0 - 120 && car.x <= z.x1);
  if (zone) {
    if (!state.boss) state.boss = { x: car.x + 260, y: 70, nextReticle: 1, active: true };
    const boss = state.boss;
    boss.active = true;
    boss.x = car.x + 260;
    boss.y = 70 + 6 * Math.sin(state.time * 2.4);
    boss.nextReticle -= dt;
    if (boss.nextReticle <= 0 && car.x >= zone.x0) {
      boss.nextReticle = RETICLE_EVERY_SEC;
      const x = car.x + Math.max(state.baseSpeed, car.speed) * RETICLE_LEAD_SEC;
      const gy = groundYAt(track, x);
      const clear = groundYAt(track, x - 30) !== null && groundYAt(track, x + 30) !== null;
      if (x <= zone.x1 && gy !== null && clear) {
        const reticle = { id: -++state.fxId, x, y: gy, timer: RETICLE_SEC };
        state.reticles.push(reticle);
        emit(state, { type: 'reticle', reticleId: reticle.id, x, y: gy });
      }
    }
  } else if (state.boss) state.boss.active = false;

  for (const reticle of state.reticles) {
    reticle.timer -= dt;
    if (reticle.timer > 0) continue;
    const crate = {
      id: reticle.id,
      x: reticle.x,
      y: reticle.y - 120,
      vy: CRATE_FALL_VY,
      landed: false,
      done: false,
    };
    state.crates.push(crate);
    emit(state, { type: 'crateDrop', crateId: crate.id, x: crate.x, y: crate.y });
  }
  if (state.reticles.some((r) => r.timer <= 0)) state.reticles = state.reticles.filter((r) => r.timer > 0);

  for (const crate of state.crates) {
    if (crate.done || crate.landed) continue;
    crate.vy = Math.min(MAX_FALL_SPEED, crate.vy + GRAVITY * dt);
    crate.y += crate.vy * dt;
    const gy = groundYAt(track, crate.x);
    if (gy !== null && crate.y + CRATE_HALF >= gy) {
      crate.y = gy - CRATE_HALF;
      crate.landed = true;
    } else if (crate.y > track.deathY) crate.done = true;
  }
  if (state.crates.some((c) => c.done || c.x < car.x - 300))
    state.crates = state.crates.filter((c) => !c.done && c.x >= car.x - 300);
}

function touchCrates(state: GameState, perks: RolePerks, input: InputFrame, prevBottom: number): void {
  const car = state.car;
  for (const crate of state.crates) {
    if (crate.done || !hitsBox(car, crate.x, crate.y, CRATE_HALF, CRATE_HALF)) continue;
    crate.done = true;
    emit(state, { type: 'crateSmash', crateId: crate.id, x: crate.x, y: crate.y });
    if (car.surface === 'air' && car.vy >= STOMP_MIN_VY && prevBottom <= crate.y + 2) {
      const { combo, coins, high } = comboBounce(state, perks, input, 1);
      emit(state, {
        type: 'stomp',
        target: 'crate',
        x: crate.x,
        y: crate.y - CRATE_HALF,
        combo,
        coins,
        high,
      });
      continue;
    }
    if (hasPower(state, 'glitter_mug')) {
      popCoins(state, GLITTER_SMASH_COINS, crate.x, crate.y - 14, car.speed, -60);
      continue;
    }
    hitCar(state, 'crate');
    if (state.phase !== 'ride') return;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Gimmicks: race, chase and the snowball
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
      !car.cannonFlight &&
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

function placeSnowball(state: GameState): void {
  const x = state.car.x - SNOWBALL_START_GAP;
  const { y } = runnerY(state.track, x, SNOWBALL_RADIUS);
  state.snowball = { x, y, radius: SNOWBALL_RADIUS, speed: state.baseSpeed * SNOWBALL_SPEED_MULT, spin: 0 };
}

/** The Rolling Snowball rumbles after the car, rubber-banded to stay close; catching it costs a hit. */
function updateSnowball(state: GameState, dt: number): void {
  const ball = state.snowball;
  if (!ball) return;
  const car = state.car;
  ball.speed = state.baseSpeed * SNOWBALL_SPEED_MULT;
  ball.x = Math.max(ball.x + ball.speed * dt, car.x - SNOWBALL_MAX_GAP);
  ball.spin += (ball.speed * dt) / ball.radius;
  ball.y = runnerY(state.track, ball.x, ball.radius).y;
  if (ball.x + ball.radius * 0.7 < car.x - CAR_HALF_W) return;
  ball.x -= SNOWBALL_PUSHBACK;
  ball.y = runnerY(state.track, ball.x, ball.radius).y;
  emit(state, { type: 'snowball', phase: 'hit', x: car.x, y: car.y });
  hitCar(state, 'snowball');
}

// ---------------------------------------------------------------------------------------------------------
// Checkpoints, failing and finishing
// ---------------------------------------------------------------------------------------------------------

function takeSnapshot(state: GameState): void {
  const x = state.track.checkpointX ?? state.car.x;
  const track = state.track;
  state.checkpoint = {
    x,
    coins: state.coins,
    letters: [...state.letters],
    golden: state.golden,
    coinBonusClaimed: state.coinBonusClaimed,
    gateStates: Object.fromEntries(track.gates.map((g) => [g.id, g.open])),
    takenIds: track.pickups
      .filter((p) => p.taken && (p.kind === 'coin' ? (p.homeX ?? p.x) : p.x) < x && p.id > 0)
      .map((p) => p.id),
    rivals: state.rivals.map((r) => ({ x: r.x, finishTime: r.finishTime })),
    brokenWallIds: track.walls.filter((w) => w.broken && w.x < x).map((w) => w.id),
    switchStates: Object.fromEntries(track.switches.map((s) => [s.id, s.up])),
    fallenCrumbleIds: track.crumbles.filter((c) => c.fallen).map((c) => c.id),
    defeatedEnemyIds: track.enemies.filter((e) => e.defeated && e.baseX < x).map((e) => e.id),
  };
}

/** The snapshot a respawn restores: the photo checkpoint, or the very start. */
function restorePoint(state: GameState): CheckpointSnapshot {
  if (state.checkpoint) return state.checkpoint;
  const track = state.track;
  return {
    x: track.startX,
    coins: 0,
    letters: [],
    golden: false,
    coinBonusClaimed: false,
    gateStates: Object.fromEntries(track.gates.map((g) => [g.id, g.initialOpen])),
    takenIds: [],
    rivals: state.rivals.map((r) => ({
      x: track.startX + RIVAL_HEAD_STARTS[r.index],
      finishTime: null,
    })),
    brokenWallIds: [],
    switchStates: Object.fromEntries(track.switches.map((s) => [s.id, s.initialUp])),
    fallenCrumbleIds: [],
    defeatedEnemyIds: [],
  };
}

/** A fatal hit or fall: the crash plays out for `CRASH_SEC`, then the respawn (or the Endless results). */
function fail(state: GameState, cause: FailCause): void {
  state.deaths++;
  state.lastFail = cause;
  emit(state, { type: 'fail', cause });
  const car = state.car;
  state.crashX = car.x;
  if (cause !== 'pit') car.vy = CRASH_POP_VY;
  car.surface = 'air';
  car.railId = null;
  car.invuln = 0;
  car.boostTimer = 0;
  car.burstTimer = 0;
  car.speed *= 0.5;
  setPhase(state, 'crashed');
}

function stepCrash(state: GameState, dt: number): void {
  const car = state.car;
  car.vy += GRAVITY * dt;
  car.y += car.vy * dt;
  car.speed *= Math.exp(-1.5 * dt);
  car.x += car.speed * dt;
  car.angle += CRASH_SPIN * dt;
  if (state.phaseTime < CRASH_SEC - 1e-6) return;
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
  if (state.askOnDeath) {
    setPhase(state, 'down');
    return;
  }
  state.crashX = null;
  respawn(state);
}

/** Try again after a ride crash: respawns from the checkpoint (or the start). False unless waiting in `down`. */
export function continueRun(state: GameState): boolean {
  if (state.phase !== 'down') return false;
  state.crashX = null;
  respawn(state);
  return true;
}

/**
 * Puts the car back at the checkpoint (or the lift hill) with both riders. Anything collected before the arch
 * stays collected; everything after it resets (coins, letters, enemies, walls, trestles, switches), so nothing
 * can be farmed.
 */
function respawn(state: GameState): void {
  const point = restorePoint(state);
  const track = state.track;
  const taken = new Set(point.takenIds);
  track.pickups = track.pickups.filter((p) => !(p.kind === 'coin' && p.popped));
  for (const p of track.pickups) {
    if (p.kind === 'coin' && p.homeX !== undefined && p.homeY !== undefined) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.pull = undefined;
    }
    p.taken = taken.has(p.id) || (p.kind === 'mystery' && state.foundFriend !== null);
  }
  state.coins = point.coins;
  state.letters = [...point.letters];
  state.golden = point.golden;
  state.coinBonusClaimed = point.coinBonusClaimed;
  for (const gate of track.gates) {
    gate.open = point.gateStates[gate.id] ?? gate.initialOpen;
    gate.smashed = false;
  }
  track.barrels = track.barrels.filter((b) => !b.tossed);
  for (const barrel of track.barrels) {
    if (barrel.spawnX > point.x) {
      barrel.x = barrel.spawnX;
      barrel.y = (groundYAt(track, barrel.spawnX) ?? barrel.y + BARREL_RADIUS) - BARREL_RADIUS;
      barrel.active = false;
      barrel.done = false;
    }
  }
  const broken = new Set(point.brokenWallIds);
  for (const wall of track.walls) wall.broken = broken.has(wall.id);
  for (const sw of track.switches) sw.up = point.switchStates[sw.id] ?? sw.initialUp;
  const fallen = new Set(point.fallenCrumbleIds);
  for (const c of track.crumbles) {
    if (fallen.has(c.id)) continue;
    c.fallen = false;
    c.touchedAt = null;
    setCrumbleSegment(track, c.id, 'flat');
  }
  const defeated = new Set(point.defeatedEnemyIds);
  for (const e of track.enemies) {
    if (defeated.has(e.id)) continue;
    e.x = e.baseX;
    e.y = e.baseY;
    e.vy = 0;
    e.lane = e.baseLane;
    e.activated = false;
    e.defeated = false;
    e.airborne = false;
    e.angle = 0;
    e.tossTimer = e.kind === 'tosser' ? TOSS_SEC * 0.5 : 0;
    e.tosses = 0;
    e.tumble = null;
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
  if (state.power) emit(state, { type: 'powerEnd', power: state.power.id });
  state.power = null;
  state.flareTimer = 0;
  state.reticles = [];
  state.crates = [];
  if (state.boss) state.boss.active = false;
  state.car = newCar(track, point.x);
  state.car.invuln = INVULN_SEC;
  const nextCallout = track.callouts.findIndex((c) => c.x > point.x);
  state.calloutIndex = nextCallout < 0 ? track.callouts.length : nextCallout;
  if (state.chase) {
    state.chase.timer = CHASE_START_SEC;
    placeVillain(state);
  }
  if (state.snowball) placeSnowball(state);
  if (state.rivals.length > 0) state.rank = computeRank(state);
  emit(state, { type: 'respawn', x: point.x });
  state.liftShort = true;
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
  if (state.power) {
    emit(state, { type: 'powerEnd', power: state.power.id });
    state.power = null;
  }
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
    foundFriend: state.foundFriend,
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
  if (state.car.surface === 'cannon') {
    state.car.surface = 'air';
    state.car.cannonId = null;
  }
  if (state.phase === 'lift') state.phase = 'ride';
  const box = state.track.pickups.find((p) => p.kind === 'mystery');
  if (box?.kind === 'mystery') state.foundFriend = box.friendId;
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

/** Endless: the park changes as the car passes each theme zone. */
function updateThemeZone(state: GameState): void {
  let theme = state.theme;
  for (const zone of state.track.themeZones) if (zone.x <= state.car.x) theme = zone.theme;
  if (theme !== state.theme) {
    state.theme = theme;
    emit(state, { type: 'parkChange', theme });
  }
}

/**
 * Builds seeded chunks ahead of the car and forgets track far behind it. Parks come in a seeded shuffle of all
 * 7, switching every `ENDLESS_CHUNKS_PER_PARK` chunks; each park streams its own chunk pool.
 */
function streamEndless(state: GameState): void {
  const endless = state.endless;
  if (!endless) return;
  const track = state.track;
  while (endless.cursorX - state.car.x < ENDLESS_BUILD_AHEAD) {
    if (endless.chunksBuilt > 0 && endless.chunksBuilt % ENDLESS_CHUNKS_PER_PARK === 0) {
      const last = endless.parkOrder[endless.parkIndex];
      endless.parkIndex++;
      if (endless.parkIndex >= endless.parkOrder.length) {
        endless.parkOrder = shuffleParks(state, THEME_IDS, last);
        endless.parkIndex = 0;
      }
      track.themeZones.push({ x: endless.cursorX, theme: endless.parkOrder[endless.parkIndex] });
    }
    const park = endless.parkOrder[endless.parkIndex];
    const b = createBuilder(null, state.baseSpeed, track);
    b.x = endless.cursorX;
    b.y = endless.cursorY;
    b.nextId = endless.nextId;
    const meters = (endless.cursorX - track.startX) / PX_PER_METER;
    const spec = nextEndlessChunk(state, endless.lastChunk, meters, park);
    const start = b.x;
    appendChunk(b, { ...spec, buddy: endless.chunksBuilt % 5 === 4 });
    const power = meters >= 60 ? endlessPower(state) : null;
    if (power) addPowerBarrel(b, start + 24, power);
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
    track.enemies = track.enemies.filter((e) => e.x >= cutoff || e.baseX >= cutoff);
    track.walls = track.walls.filter((w) => w.x >= cutoff);
    track.cannons = track.cannons.filter((c) => c.x >= cutoff);
    track.pendulums = track.pendulums.filter((p) => p.pivotX + p.length >= cutoff);
    track.crumbles = track.crumbles.filter((c) => c.x1 >= cutoff);
    track.updrafts = track.updrafts.filter((u) => u.x1 >= cutoff);
    track.switches = track.switches.filter((s) => s.x >= cutoff);
    track.raidZones = track.raidZones.filter((z) => z.x1 >= cutoff);
    const lastPassed = track.themeZones.filter((z) => z.x <= cutoff).pop();
    track.themeZones = [...(lastPassed ? [lastPassed] : []), ...track.themeZones.filter((z) => z.x > cutoff)];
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
      enemies: track.enemies.map((e) => ({ ...e, tumble: e.tumble ? { ...e.tumble } : null })),
      walls: track.walls.map((w) => ({ ...w })),
      cannons: [...track.cannons],
      pendulums: [...track.pendulums],
      crumbles: track.crumbles.map((c) => ({ ...c })),
      updrafts: [...track.updrafts],
      switches: track.switches.map((s) => ({ ...s })),
      raidZones: [...track.raidZones],
      themeZones: [...track.themeZones],
    },
    car: { ...state.car },
    seats: { ...state.seats },
    parachute: state.parachute ? { ...state.parachute } : null,
    letters: [...state.letters],
    rivals: state.rivals.map((r) => ({ ...r, pair: [...r.pair] as Rival['pair'] })),
    chase: state.chase ? { ...state.chase } : null,
    power: state.power ? { ...state.power } : null,
    snowball: state.snowball ? { ...state.snowball } : null,
    boss: state.boss ? { ...state.boss } : null,
    reticles: state.reticles.map((r) => ({ ...r })),
    crates: state.crates.map((c) => ({ ...c })),
    beat: state.beat ? { ...state.beat } : null,
    endless: state.endless ? { ...state.endless, parkOrder: [...state.endless.parkOrder] } : null,
    prevInput: { ...state.prevInput },
    events: [],
  };
}
