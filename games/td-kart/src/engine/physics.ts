import {
  ACCEL_BASE,
  BASE_TOP_SPEED,
  BOOST_MULT,
  BOOST_PAD_TIME,
  BRAKE_DECEL,
  CC_MULTIPLIER,
  COAST_DECEL,
  COIN_SPEED_BONUS,
  COINS_LOST_ON_HIT,
  COINS_LOST_ON_RESCUE,
  CUT_SLACK,
  DRIFT_GRIP,
  DROPPED_COIN_DELAY,
  DROPPED_COIN_RADIUS,
  FLYOVER_TAKEOFF_ZONE,
  GRIP_BASE,
  HOP_DURATION,
  HOP_PEAK,
  ICE_GRIP,
  INVULN_TIME,
  JUMP_DURATION,
  JUMP_PEAK,
  KART_RADIUS,
  MIN_DRIFT_SPEED,
  MINI_TURBO_CHARGE,
  MINI_TURBO_ENABLED,
  MINI_TURBO_MULT,
  MINI_TURBO_TIME,
  OFFTRACK_LIMIT,
  OVERSPEED_DECEL,
  RESCUE_TIME,
  REVERSE_SPEED,
  ROJAO_FINISH_MARGIN,
  ROJAO_MAX_EXTRA,
  ROJAO_RAMP,
  ROJAO_RELEASE_BOOST,
  ROJAO_RELEASE_INVULN,
  ROJAO_SPEED_MULT,
  ROJAO_TIME,
  SHRINK_SPEED_MULT,
  SHRUNK_SCALE,
  SPIN_TIME,
  STAR_SPEED_MULT,
  SURFACE_SPEED,
  TURN_BASE,
  TURN_PER_HANDLING,
  WORLD_SIZE,
} from './constants';
import {
  getTrack,
  isRoadSurface,
  lanePoint,
  makeProbe,
  probeKart,
  probeTrack,
  type ResolvedFlyover,
  sampleAhead,
  type Track,
} from './tracks';
import type { InputState, KartState, RaceState, SurfaceType } from './types';

const probe = makeProbe();

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Top speed before CPU scaling: stats, engine class, coins, star, boosts and shrink. */
export function topSpeed(state: RaceState, k: KartState): number {
  let v = BASE_TOP_SPEED * (1 + 0.035 * (k.stats.speed - 3)) * CC_MULTIPLIER[state.config.cc];
  v *= 1 + COIN_SPEED_BONUS * k.coins;
  if (k.starTimer > 0) v *= STAR_SPEED_MULT;
  if (k.boostTimer > 0) v *= k.boostMult;
  if (k.shrinkTimer > 0) v *= SHRINK_SPEED_MULT;
  return v;
}

export function kartRadius(k: KartState): number {
  return k.shrinkTimer > 0 ? KART_RADIUS * SHRUNK_SCALE : KART_RADIUS;
}

/** Off-road slowdown is ignored under a Mushroom/boost pad or a Star. */
export function ignoresOffroad(k: KartState): boolean {
  return k.starTimer > 0 || (k.boostTimer > 0 && k.boostMult >= BOOST_MULT);
}

export function applyBoost(k: KartState, time: number, mult: number): void {
  k.boostMult = k.boostTimer > 0 ? Math.max(k.boostMult, mult) : mult;
  k.boostTimer = Math.max(k.boostTimer, time);
}

export function startAir(k: KartState, duration: number, peak: number): void {
  k.airDuration = duration;
  k.airTimer = duration;
  k.airPeak = peak;
}

/** Stars and Rojão rides shrug off every hit. */
export function isInvincible(k: KartState): boolean {
  return k.starTimer > 0 || k.rojaoTimer > 0;
}

/**
 * Spins a kart out. `loseCoins` knocks `coinsLost` coins loose (3 for items and hazards), scattered in a
 * triangle around it. Stars, Rojão rides,
 * rescues and invulnerability protect it. Returns whether the hit landed.
 */
export function hitKart(
  state: RaceState,
  k: KartState,
  cause: string,
  { loseCoins = true, spin = SPIN_TIME, ignoreInvuln = false, coinsLost = COINS_LOST_ON_HIT } = {},
): boolean {
  if (isInvincible(k) || k.rescueTimer > 0 || k.finished) return false;
  if (!ignoreInvuln && k.invulnTimer > 0) return false;
  k.spinTimer = spin;
  k.invulnTimer = spin + INVULN_TIME;
  k.driftDir = 0;
  k.driftTimer = 0;
  k.driftSparked = false;
  k.boostTimer = 0;
  k.boostMult = 1;
  state.events.push(loseCoins ? { type: 'hit', kartId: k.id, cause } : { type: 'spin', kartId: k.id });
  if (loseCoins) scatterCoins(state, k, coinsLost);
  return true;
}

/** Takes up to `count` coins off a kart; returns how many it actually had. */
export function dropCoins(state: RaceState, k: KartState, count = COINS_LOST_ON_HIT): number {
  const lost = Math.min(k.coins, count);
  if (lost <= 0) return 0;
  k.coins -= lost;
  state.events.push({ type: 'coins_lost', kartId: k.id, count: lost });
  return lost;
}

/**
 * Knocks coins loose onto the road at the corners of a triangle around the kart (one pointing ahead),
 * pickable by anyone after `DROPPED_COIN_DELAY`. A corner over the void or a wall lands under the kart.
 */
export function scatterCoins(state: RaceState, k: KartState, count = COINS_LOST_ON_HIT): void {
  const lost = dropCoins(state, k, count);
  if (lost <= 0) return;
  const track = getTrack(state.config.trackId);
  // Spent coins don't need to stay in the list.
  if (state.coins.length > track.coins.length)
    state.coins = state.coins.filter((c) => !c.taken || c.readyAt === undefined);
  for (let i = 0; i < lost; i++) {
    const a = k.angle + (i * Math.PI * 2) / 3;
    let x = k.x + Math.cos(a) * DROPPED_COIN_RADIUS;
    let y = k.y + Math.sin(a) * DROPPED_COIN_RADIUS;
    const surface = probeTrack(track, x, y, probe).surface;
    if (surface === 'void' || surface === 'wall') {
      x = k.x;
      y = k.y;
    }
    state.coins.push({ x, y, taken: false, readyAt: state.time + DROPPED_COIN_DELAY });
  }
}

/** Grounded kart touched the void or strayed off the circuit: the dog official fishes it out. */
export function startRescue(state: RaceState, k: KartState): void {
  if (k.rescueTimer > 0) return;
  k.rescueTimer = RESCUE_TIME;
  k.speed = 0;
  k.vx = 0;
  k.vy = 0;
  k.spinTimer = 0;
  k.driftDir = 0;
  k.driftTimer = 0;
  k.boostTimer = 0;
  k.boostMult = 1;
  k.offroadS = -1;
  k.offroadTravel = 0;
  k.flight = null;
  dropCoins(state, k, COINS_LOST_ON_RESCUE);
  state.events.push({ type: 'rescue', kartId: k.id });
}

/** Whether the lane ahead of `sample` drops into the void soon (e.g. between a jump strip and its gap). */
function voidAhead(track: Track, sample: number, lateral: number): boolean {
  for (let d = track.spacing; d <= 72; d += track.spacing) {
    const i = sampleAhead(track, sample, d);
    const x = track.sx[i] - track.ty[i] * lateral * track.hw[i];
    const y = track.sy[i] + track.tx[i] * lateral * track.hw[i];
    if (probeTrack(track, x, y, probe).surface === 'void') return true;
  }
  return false;
}

/** Puts a rescued kart back on the road near its last safe point, facing forward. */
export function finishRescue(state: RaceState, k: KartState, track: Track): void {
  probeTrack(track, k.lastSafe.x, k.lastSafe.y, probe, k.roadSample);
  let sample = probe.sample;
  const lateral = clamp(probe.lateral, -0.5, 0.5);
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 60; tries++) {
    x = track.sx[sample] - track.ty[sample] * lateral * track.hw[sample];
    y = track.sy[sample] + track.tx[sample] * lateral * track.hw[sample];
    const surface = probeTrack(track, x, y, probe, sample).surface;
    if (
      (surface === 'road' || surface === 'finish' || surface === 'ice') &&
      !voidAhead(track, sample, lateral)
    )
      break;
    const b = track.branch[sample];
    if (b >= 0) {
      const info = track.branches[b];
      sample = sample > info.start ? sample - 1 : info.fork;
    } else {
      sample = (sample - 1 + track.count) % track.count;
    }
  }
  k.x = x;
  k.y = y;
  k.prevX = x;
  k.prevY = y;
  k.angle = Math.atan2(track.ty[sample], track.tx[sample]);
  k.prevAngle = k.angle;
  k.roadSample = sample;
  k.speed = 0;
  k.vx = 0;
  k.vy = 0;
  k.z = 0;
  k.airTimer = 0;
  k.rescueTimer = 0;
  k.invulnTimer = INVULN_TIME;
  state.events.push({ type: 'rescue_done', kartId: k.id });
}

function tick(v: number, dt: number): number {
  return v > dt ? v - dt : 0;
}

/** The flyover whose ramp is at main-loop sample `sample`, if any. */
export function flyoverAt(track: Track, sample: number): ResolvedFlyover | null {
  if (track.branch[sample] >= 0) return null;
  const s = track.s[sample];
  for (const f of track.flyovers) {
    const d = (((s - f.from) % track.length) + track.length) % track.length;
    if (d < FLYOVER_TAKEOFF_ZONE || d > track.length - FLYOVER_TAKEOFF_ZONE) return f;
  }
  return null;
}

/** Launches a guided flight off a flyover ramp: straight to the landing point, whatever the input. */
export function startFlight(state: RaceState, k: KartState, track: Track, f: ResolvedFlyover): void {
  const lateral = clamp(probe.lateral, -0.6, 0.6);
  const land = lanePoint(track, f.to, lateral);
  const dist = Math.hypot(land.x - k.x, land.y - k.y);
  const speed = Math.max(k.speed, BASE_TOP_SPEED * CC_MULTIPLIER[state.config.cc] * 0.95);
  k.flight = {
    x0: k.x,
    y0: k.y,
    x1: land.x,
    y1: land.y,
    angle: Math.atan2(land.y - k.y, land.x - k.x),
    land: Math.round(f.to / track.spacing) % track.count,
  };
  k.speed = speed;
  k.angle = k.flight.angle;
  k.driftDir = 0;
  k.driftTimer = 0;
  k.driftSparked = false;
  startAir(k, Math.max(0.6, dist / speed), f.peak);
  state.events.push({ type: 'jump', kartId: k.id });
}

function stepFlight(state: RaceState, k: KartState, track: Track, dt: number): void {
  const f = k.flight;
  if (!f) return;
  k.airTimer = tick(k.airTimer, dt);
  const t = 1 - k.airTimer / k.airDuration;
  k.x = f.x0 + (f.x1 - f.x0) * t;
  k.y = f.y0 + (f.y1 - f.y0) * t;
  k.z = k.airTimer > 0 ? 4 * k.airPeak * t * (1 - t) : 0;
  k.angle = f.angle;
  k.vx = Math.cos(f.angle) * k.speed;
  k.vy = Math.sin(f.angle) * k.speed;
  k.steerVisual *= Math.exp(-10 * dt);
  k.spinTimer = tick(k.spinTimer, dt);
  probeKart(track, k, probe);
  if (k.airTimer > 0) return;
  k.flight = null;
  k.roadSample = f.land;
  k.angle = Math.atan2(track.ty[f.land], track.tx[f.land]);
  k.vx = Math.cos(k.angle) * k.speed;
  k.vy = Math.sin(k.angle) * k.speed;
  state.events.push({ type: 'land', kartId: k.id });
}

/**
 * Advances one kart by `dt`: timers, hop/drift/mini-turbo, throttle, steering, surfaces, grip and
 * walls. `scale` multiplies the top speed (CPU skill and rubber-banding).
 */
export function stepKart(
  state: RaceState,
  k: KartState,
  input: InputState,
  track: Track,
  dt: number,
  scale = 1,
): void {
  k.prevX = k.x;
  k.prevY = k.y;
  k.prevAngle = k.angle;
  k.invulnTimer = tick(k.invulnTimer, dt);
  k.starTimer = tick(k.starTimer, dt);
  k.shrinkTimer = tick(k.shrinkTimer, dt);
  k.boostTimer = tick(k.boostTimer, dt);
  if (k.boostTimer <= 0) k.boostMult = 1;

  if (k.rojaoTimer > 0) {
    stepRojao(state, k, track, dt);
    return;
  }

  if (k.flight) {
    stepFlight(state, k, track, dt);
    return;
  }

  if (k.rescueTimer > 0) {
    k.rescueTimer -= dt;
    k.speed = 0;
    k.vx = 0;
    k.vy = 0;
    if (k.rescueTimer <= 0) finishRescue(state, k, track);
    return;
  }

  if (k.airTimer > 0) {
    k.airTimer = tick(k.airTimer, dt);
    const t = 1 - k.airTimer / k.airDuration;
    k.z = k.airTimer > 0 ? 4 * k.airPeak * t * (1 - t) : 0;
    if (k.airTimer <= 0 && k.airDuration > HOP_DURATION + 0.01) {
      state.events.push({ type: 'land', kartId: k.id });
    }
  }
  const grounded = k.airTimer <= 0;
  const surface: SurfaceType = probeKart(track, k, probe).surface;
  const top = topSpeed(state, k) * scale;
  const handlingTurn = TURN_BASE + TURN_PER_HANDLING * (k.stats.handling - 3);

  if (k.spinTimer > 0) {
    k.spinTimer = tick(k.spinTimer, dt);
    k.speed *= Math.exp(-2.6 * dt);
  } else {
    // Hop: R / L. Steering at the hop locks a drift direction.
    if (input.driftPressed && grounded) {
      startAir(k, HOP_DURATION, HOP_PEAK);
      state.events.push({ type: 'hop', kartId: k.id });
      const steerDir = input.steer > 0.25 ? 1 : input.steer < -0.25 ? -1 : 0;
      k.driftDir = steerDir !== 0 && k.speed > MIN_DRIFT_SPEED && input.accel ? steerDir : 0;
      k.driftTimer = 0;
      k.driftSparked = false;
    }
    if (k.driftDir !== 0) {
      if (!input.drift || k.speed < MIN_DRIFT_SPEED || !input.accel) {
        if (MINI_TURBO_ENABLED && k.driftTimer >= MINI_TURBO_CHARGE) {
          applyBoost(k, MINI_TURBO_TIME, MINI_TURBO_MULT);
          state.events.push({ type: 'mini_turbo', kartId: k.id });
        }
        k.driftDir = 0;
        k.driftTimer = 0;
        k.driftSparked = false;
      } else if (grounded) {
        k.driftTimer += dt;
        if (MINI_TURBO_ENABLED && k.driftTimer >= MINI_TURBO_CHARGE && !k.driftSparked) {
          k.driftSparked = true;
          state.events.push({ type: 'drift_spark', kartId: k.id });
        }
      }
    }

    const speedFactor = clamp(Math.abs(k.speed) / 70, 0, 1) * Math.sign(k.speed || 1);
    const turn =
      k.driftDir !== 0
        ? k.driftDir * (0.6 + 0.55 * input.steer * k.driftDir) * handlingTurn * 1.1
        : input.steer * handlingTurn;
    k.angle += turn * speedFactor * dt;
    k.steerVisual +=
      ((k.driftDir !== 0 ? k.driftDir * 1.4 : input.steer) - k.steerVisual) * Math.min(1, dt * 10);

    const accelRate = ACCEL_BASE * (1 + 0.16 * (k.stats.accel - 3));
    if (k.boostTimer > 0 && k.speed < top) {
      k.speed = Math.min(top, k.speed + accelRate * 6 * dt);
    } else if (input.accel && !input.brake) {
      if (k.speed < 0) k.speed = Math.min(0, k.speed + BRAKE_DECEL * dt);
      else if (k.speed < top) k.speed = Math.min(top, k.speed + accelRate * dt * (1.6 - k.speed / top));
    } else if (input.brake) {
      if (k.speed > 0) k.speed = Math.max(0, k.speed - BRAKE_DECEL * dt);
      else k.speed = Math.max(-REVERSE_SPEED, k.speed - 90 * dt);
    } else if (k.speed > 0) {
      k.speed = Math.max(0, k.speed - COAST_DECEL * dt);
    } else {
      k.speed = Math.min(0, k.speed + COAST_DECEL * dt);
    }
  }

  // Surface effects on the ground.
  if (grounded) {
    if (surface === 'boost') {
      if (!k.onBoostPad) state.events.push({ type: 'boost', kartId: k.id });
      applyBoost(k, BOOST_PAD_TIME, BOOST_MULT);
      k.speed = Math.max(k.speed, topSpeed(state, k) * scale);
    } else if (surface === 'jump' && k.rescueTimer <= 0 && flyoverAt(track, probe.sample)) {
      startFlight(state, k, track, flyoverAt(track, probe.sample) as ResolvedFlyover);
      return;
    } else if (surface === 'jump' && k.rescueTimer <= 0) {
      startAir(k, JUMP_DURATION, JUMP_PEAK);
      k.speed = Math.max(k.speed, BASE_TOP_SPEED * CC_MULTIPLIER[state.config.cc] * 0.95);
      k.driftDir = 0;
      state.events.push({ type: 'jump', kartId: k.id });
    } else if (surface === 'oil') {
      hitKart(state, k, 'oil', { loseCoins: false });
    } else if (surface === 'void') {
      startRescue(state, k);
      return;
    }
  }
  k.onBoostPad = surface === 'boost';

  let cap = Number.POSITIVE_INFINITY;
  if (grounded && !ignoresOffroad(k)) {
    if (surface === 'offroad_light') cap = top * SURFACE_SPEED.offroad_light;
    else if (surface === 'offroad_heavy') cap = top * SURFACE_SPEED.offroad_heavy;
  }
  if (k.speed > cap) k.speed = Math.max(cap, k.speed - OVERSPEED_DECEL * dt);
  if (k.speed > top && k.boostTimer <= 0) k.speed = Math.max(top, k.speed - OVERSPEED_DECEL * 0.5 * dt);

  let grip = GRIP_BASE * (1 + 0.08 * (k.stats.handling - 3));
  if (!grounded) grip = 0.8;
  else if (surface === 'ice') grip = ICE_GRIP;
  else if (k.driftDir !== 0) grip = DRIFT_GRIP;
  const fx = Math.cos(k.angle);
  const fy = Math.sin(k.angle);
  const blend = Math.min(1, grip * dt);
  k.vx += (fx * k.speed - k.vx) * blend;
  k.vy += (fy * k.speed - k.vy) * blend;

  moveKart(state, k, track, dt);

  if (k.offroadS >= 0) k.offroadTravel += Math.hypot(k.x - k.prevX, k.y - k.prevY);
  if (k.z === 0 && k.rescueTimer <= 0) {
    const here = probeKart(track, k, probe).surface;
    // Before `lastSafe` moves: a cut sends the kart back to where it left the road.
    if (checkOffTrack(state, k, track)) return;
    if (here === 'road' || here === 'finish') k.lastSafe = { x: k.x, y: k.y, angle: k.angle };
  }
}

/** Length of the road edge on `side` from track distance `from` to `to` (the shortest legal line). */
function edgeLength(track: Track, from: number, to: number, side: number): number {
  let length = 0;
  let prev = lanePoint(track, from, side);
  for (let s = from + 8; s < to + 8; s += 8) {
    const p = lanePoint(track, Math.min(s, to), side);
    length += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return length;
}

/**
 * Keeps karts on the circuit (reads the `probe` just taken at the kart): a few meters onto the grass is
 * fine, but wandering more than `OFFTRACK_LIMIT` out, or rejoining the road having skipped far more road
 * edge than it drove (a human cutting across the infield; hugging the inside of a hairpin is fine — CPUs
 * keep their racing line), calls the dog official, who puts the kart back where it left the road. Returns whether the rescue started.
 */
function checkOffTrack(state: RaceState, k: KartState, track: Track): boolean {
  const off = probe.edgeDist > 0 && (probe.surface === 'offroad_light' || probe.surface === 'offroad_heavy');
  if (off) {
    if (k.offroadS < 0) {
      k.offroadSide = probe.lateral < 0 ? -1 : 1;
      probeTrack(track, k.lastSafe.x, k.lastSafe.y, probe, k.roadSample);
      k.offroadBranch = track.branch[probe.sample] >= 0;
      k.offroadS = track.s[probe.sample];
      k.offroadTravel = Math.hypot(k.x - k.lastSafe.x, k.y - k.lastSafe.y);
      return false;
    }
    if (probe.edgeDist <= OFFTRACK_LIMIT) return false;
  } else {
    if (k.offroadS < 0) return false;
    const to = track.s[probe.sample];
    let skipped = to - k.offroadS;
    if (skipped > track.length / 2) skipped -= track.length;
    else if (skipped < -track.length / 2) skipped += track.length;
    // Branch stretches map their arc length onto the main loop's, so only the distance limit applies there.
    const cut =
      k.isHuman &&
      !k.offroadBranch &&
      track.branch[probe.sample] < 0 &&
      skipped > k.offroadTravel + CUT_SLACK &&
      edgeLength(track, k.offroadS, k.offroadS + skipped, k.offroadSide) > k.offroadTravel + CUT_SLACK;
    k.offroadS = -1;
    k.offroadTravel = 0;
    if (!cut) return false;
  }
  startRescue(state, k);
  return true;
}

/** Starts a Rojão ride from wherever the kart is: it joins the main loop's racing line. */
export function startRojao(state: RaceState, k: KartState, track: Track): void {
  probeKart(track, k, probe);
  k.flight = null;
  const sample = probe.mainSample >= 0 ? probe.mainSample : probe.sample;
  k.rojaoTimer = ROJAO_TIME;
  k.rojaoAge = 0;
  k.rojaoS = track.s[sample];
  k.rojaoLat = clamp(probe.lateral, -0.9, 0.9);
  k.spinTimer = 0;
  k.shrinkTimer = 0;
  k.airTimer = 0;
  k.z = 0;
  k.driftDir = 0;
  k.driftTimer = 0;
  k.driftSparked = false;
  k.boostTimer = 0;
  k.boostMult = 1;
  state.events.push({ type: 'rojao_start', kartId: k.id });
}

/** Rocket speed of a Rojão ride for this race's engine class. */
export function rojaoSpeed(state: RaceState): number {
  return BASE_TOP_SPEED * CC_MULTIPLIER[state.config.cc] * ROJAO_SPEED_MULT;
}

/**
 * One tick of a Rojão ride: the kart is carried along the centre line (ignoring input, walls, off-road,
 * hazards and the void) at rocket speed, then let go with a short boost on solid road. On the final lap
 * it lets go before the line.
 */
function stepRojao(state: RaceState, k: KartState, track: Track, dt: number): void {
  k.rojaoAge += dt;
  const target = rojaoSpeed(state);
  const ramp = Math.min(1, k.rojaoAge / ROJAO_RAMP);
  k.speed = Math.max(k.speed, 0) + (target - Math.max(k.speed, 0)) * ramp;
  k.rojaoS += k.speed * dt;
  k.rojaoLat *= Math.exp(-3 * dt);
  const p = lanePoint(track, k.rojaoS, k.rojaoLat);
  k.vx = (p.x - k.x) / dt;
  k.vy = (p.y - k.y) / dt;
  k.x = p.x;
  k.y = p.y;
  k.angle = p.angle;
  k.steerVisual *= Math.exp(-10 * dt);
  k.z = 0;
  k.spinTimer = 0;
  k.rojaoTimer = Math.max(0, k.rojaoTimer - dt);

  const L = track.length;
  const toLine = L - (((k.rojaoS % L) + L) % L);
  const finalStretch = k.lap >= state.laps && toLine < ROJAO_FINISH_MARGIN;
  const surface = probeKart(track, k, probe).surface;
  const solid = isRoadSurface(surface) && surface !== 'jump' && surface !== 'oil';
  if (solid) k.lastSafe = { x: k.x, y: k.y, angle: k.angle };
  if (finalStretch) {
    endRojao(state, k);
    return;
  }
  if (k.rojaoTimer > 0) return;
  // Time is up: let go on solid road, or keep flying a little longer over a gap or patch.
  if (solid || k.rojaoAge >= ROJAO_TIME + ROJAO_MAX_EXTRA) endRojao(state, k);
  else k.rojaoTimer = dt;
}

function endRojao(state: RaceState, k: KartState): void {
  k.rojaoTimer = 0;
  k.rojaoAge = 0;
  k.invulnTimer = Math.max(k.invulnTimer, ROJAO_RELEASE_INVULN);
  applyBoost(k, ROJAO_RELEASE_BOOST, BOOST_MULT);
  state.events.push({ type: 'rojao_end', kartId: k.id });
}

/** Integrates position and resolves walls and solid obstacles. */
function moveKart(state: RaceState, k: KartState, track: Track, dt: number): void {
  let nx = clamp(k.x + k.vx * dt, 4, WORLD_SIZE - 4);
  let ny = clamp(k.y + k.vy * dt, 4, WORLD_SIZE - 4);
  if (k.z < 6) {
    probeTrack(track, nx, ny, probe, k.roadSample);
    if (probe.surface === 'wall') {
      const c = probe.sample;
      let ox = nx - track.sx[c];
      let oy = ny - track.sy[c];
      const m = Math.hypot(ox, oy) || 1;
      ox /= m;
      oy /= m;
      const vn = k.vx * ox + k.vy * oy;
      if (vn > 0) {
        k.vx -= 1.6 * vn * ox;
        k.vy -= 1.6 * vn * oy;
      }
      if (vn > 25) state.events.push({ type: 'wall', kartId: k.id });
      k.speed *= vn > 25 ? 0.55 : 0.9;
      // Landed inside the wall band (feather / jump): put it back beside the nearest road.
      if (probeTrack(track, k.x, k.y, probe, k.roadSample).surface === 'wall') {
        const cc = probe.sample;
        nx = track.sx[cc] + ox * (track.hw[cc] + 4);
        ny = track.sy[cc] + oy * (track.hw[cc] + 4);
      } else {
        nx = k.x - ox * 0.4;
        ny = k.y - oy * 0.4;
      }
    }
  }
  const r = kartRadius(k);
  for (const o of track.obstacles) {
    if (k.z > 10) break;
    const dx = nx - o.x;
    const dy = ny - o.y;
    const d = Math.hypot(dx, dy);
    const min = o.radius + r;
    if (d >= min || d === 0) continue;
    const ox = dx / d;
    const oy = dy / d;
    nx = o.x + ox * min;
    ny = o.y + oy * min;
    const vn = k.vx * ox + k.vy * oy;
    if (vn < 0) {
      k.vx -= 1.6 * vn * ox;
      k.vy -= 1.6 * vn * oy;
      if (vn < -25) state.events.push({ type: 'wall', kartId: k.id });
      k.speed *= 0.6;
    }
  }
  k.x = nx;
  k.y = ny;
}

/** Circle-vs-circle kart bumps: weight (boosted by a Star or a Rojão) decides who gets shoved; nobody spins. */
export function resolveBumps(state: RaceState): void {
  const karts = state.karts;
  for (let i = 0; i < karts.length; i++) {
    const a = karts[i];
    if (a.rescueTimer > 0) continue;
    for (let j = i + 1; j < karts.length; j++) {
      const b = karts[j];
      if (b.rescueTimer > 0 || Math.abs(a.z - b.z) > 8) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = kartRadius(a) + kartRadius(b);
      if (d >= min || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const wa = a.stats.weight + (a.starTimer > 0 ? 10 : 0) + (a.rojaoTimer > 0 ? 100 : 0);
      const wb = b.stats.weight + (b.starTimer > 0 ? 10 : 0) + (b.rojaoTimer > 0 ? 100 : 0);
      const overlap = min - d;
      a.x -= nx * overlap * (wb / (wa + wb));
      a.y -= ny * overlap * (wb / (wa + wb));
      b.x += nx * overlap * (wa / (wa + wb));
      b.y += ny * overlap * (wa / (wa + wb));
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv >= 0) continue;
      const impulse = (-(1.5 * rv) / (1 / wa + 1 / wb)) * 1.4;
      a.vx -= (impulse / wa) * nx;
      a.vy -= (impulse / wa) * ny;
      b.vx += (impulse / wb) * nx;
      b.vy += (impulse / wb) * ny;
      state.events.push({ type: 'bump', kartId: a.id, otherId: b.id });
    }
  }
}
