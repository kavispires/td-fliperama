import {
  BOOST_PAD_MULT,
  BOUNCE_VELOCITY,
  BUMPER_HEIGHT,
  BUMPER_WIDTH,
  CAR_HALF_H,
  CEILING_CLEARANCE,
  COIN_LIFT,
  FLAME_CYCLE_SEC,
  GRAVITY,
  JUMP_VELOCITY,
  TRACK_MAX_Y,
  TRACK_MIN_Y,
  UPPER_CLEARANCE,
} from './constants';
import { pick, random } from './prng';
import type {
  ChunkKind,
  ChunkOptions,
  ChunkSpec,
  GimmickId,
  LevelSpec,
  Pickup,
  Rail,
  RailKind,
  Segment,
  SignKind,
  Track,
} from './types';

/*
 * Piecewise track: a contiguous list of main-line segments plus auxiliary rails and entities. Rides are built
 * by chaining parameterized chunk recipes (`appendChunk`); Endless keeps appending them as the car goes.
 */

/** Below the lowest ground a car is lost. */
export const DEATH_Y = TRACK_MAX_Y + 90;

/** Chunk text for `ch(kind, opts)` in level recipes. */
export function ch(kind: ChunkKind, opts: ChunkOptions = {}): ChunkSpec {
  return { kind, ...opts };
}

// ---------------------------------------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------------------------------------

/** The segment covering `x` (binary search; segments are contiguous and sorted), or null off the track. */
export function segmentAt(segments: readonly Segment[], x: number): Segment | null {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = segments[mid];
    if (x < seg.x0) hi = mid - 1;
    else if (x >= seg.x1) lo = mid + 1;
    else return seg;
  }
  return null;
}

/** Ground height of a non-gap segment at `x`. */
export function segmentY(seg: Segment, x: number): number {
  const t = seg.x1 > seg.x0 ? Math.min(1, Math.max(0, (x - seg.x0) / (seg.x1 - seg.x0))) : 0;
  if (seg.kind === 'hill') {
    const ease = (1 - Math.cos(Math.PI * t)) / 2;
    return seg.y0 + (seg.y1 - seg.y0) * ease - seg.amp * Math.sin(Math.PI * t);
  }
  if (seg.kind === 'ramp') return seg.y0 + (seg.y1 - seg.y0) * t;
  return seg.y0;
}

/** `groundY(x)`: the main-line ground height at `x`, or null over a gap or off the built track. */
export function groundYAt(track: Pick<Track, 'segments'>, x: number): number | null {
  const seg = segmentAt(track.segments, x);
  if (!seg || seg.kind === 'gap') return null;
  return segmentY(seg, x);
}

/** dy/dx of the ground at `x` (0 over gaps). */
export function groundSlopeAt(track: Pick<Track, 'segments'>, x: number): number {
  const a = groundYAt(track, x - 3);
  const b = groundYAt(track, x + 3);
  if (a === null || b === null) {
    const here = groundYAt(track, x);
    if (here === null) return 0;
    if (a === null && b !== null) return (b - here) / 3;
    if (b === null && a !== null) return (here - a) / 3;
    return 0;
  }
  return (b - a) / 6;
}

/** True when the ground at `x` carries a boost strip. */
export function isBoostAt(track: Pick<Track, 'segments'>, x: number): boolean {
  return segmentAt(track.segments, x)?.kind === 'boost';
}

/** A rail's height at `x` (clamped to its ends). */
export function railY(rail: Rail, x: number): number {
  const t = rail.x1 > rail.x0 ? Math.min(1, Math.max(0, (x - rail.x0) / (rail.x1 - rail.x0))) : 0;
  return rail.y0 + (rail.y1 - rail.y0) * t;
}

/** Rails of `kind` spanning `x`. */
export function railsAt(track: Pick<Track, 'rails'>, x: number, kind: RailKind): Rail[] {
  return track.rails.filter((rail) => rail.kind === kind && x >= rail.x0 && x <= rail.x1);
}

/** Center height of a full-hold jump `t` seconds after take-off, relative to the take-off center (negative = up). */
export function jumpOffset(t: number, velocity = JUMP_VELOCITY): number {
  return velocity * t + 0.5 * GRAVITY * t * t;
}

/** Seconds until a full jump (launched at `velocity`) comes back down to `drop` px below its start. */
export function jumpLandTime(drop: number, velocity = JUMP_VELOCITY): number {
  return (-velocity + Math.sqrt(velocity * velocity + 2 * GRAVITY * drop)) / GRAVITY;
}

// ---------------------------------------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------------------------------------

/** Mutable build cursor. `speed` is the cruise speed used to lay coin arcs and bounce pads. */
export type TrackBuilder = {
  track: Track;
  x: number;
  y: number;
  nextId: number;
  speed: number;
  gimmicks: ReadonlySet<GimmickId>;
  /** Plain ground-row coins (trimmed first when a ride is over-stocked). */
  rowCoinIds: number[];
};

export function emptyTrack(): Track {
  return {
    segments: [],
    rails: [],
    pickups: [],
    gates: [],
    vents: [],
    barrels: [],
    bumpers: [],
    signs: [],
    startX: 16,
    checkpointX: null,
    finishX: null,
    deathY: DEATH_Y,
    length: 0,
  };
}

export function createBuilder(
  gimmicks: readonly GimmickId[],
  speed: number,
  track = emptyTrack(),
): TrackBuilder {
  return { track, x: track.length, y: 250, nextId: 1, speed, gimmicks: new Set(gimmicks), rowCoinIds: [] };
}

const clampY = (y: number) => Math.min(TRACK_MAX_Y, Math.max(TRACK_MIN_Y, y));

function pushSegment(b: TrackBuilder, seg: Omit<Segment, 'x0' | 'x1'> & { len: number }): void {
  const { len, ...rest } = seg;
  b.track.segments.push({ ...rest, x0: b.x, x1: b.x + len });
  b.x += len;
  b.track.length = b.x;
}

/** Flat ground (or a boost strip). */
export function flat(b: TrackBuilder, len: number, kind: 'flat' | 'boost' = 'flat'): void {
  pushSegment(b, { kind, len, y0: b.y, y1: b.y, amp: 0 });
}

/** A cosine-eased hill changing height by `dy` with an optional `amp` bump on top. */
export function hill(b: TrackBuilder, len: number, dy: number, amp = 0): void {
  const y1 = clampY(b.y + dy);
  const safeAmp = Math.min(amp, b.y - TRACK_MIN_Y + 10, y1 - TRACK_MIN_Y + 10);
  pushSegment(b, { kind: 'hill', len, y0: b.y, y1, amp: Math.max(0, safeAmp) });
  b.y = y1;
}

/** A straight ramp changing height by `dy`. */
export function ramp(b: TrackBuilder, len: number, dy: number): void {
  const y1 = clampY(b.y + dy);
  pushSegment(b, { kind: 'ramp', len, y0: b.y, y1, amp: 0 });
  b.y = y1;
}

/** A gap of `len`; the far side lands `dy` lower (or higher). */
export function gap(b: TrackBuilder, len: number, dy = 0): void {
  const y1 = clampY(b.y + dy);
  pushSegment(b, { kind: 'gap', len, y0: b.y, y1, amp: 0 });
  b.y = y1;
}

function nextId(b: TrackBuilder): number {
  return b.nextId++;
}

type PickupInit = Pickup extends infer P ? (P extends Pickup ? Omit<P, 'id' | 'taken'> : never) : never;

export function addPickup(b: TrackBuilder, init: PickupInit): number {
  const id = nextId(b);
  b.track.pickups.push({ ...init, id, taken: false } as Pickup);
  return id;
}

export function addSign(b: TrackBuilder, x: number, kind: SignKind): void {
  const y = groundYAt(b.track, x);
  if (y !== null) b.track.signs.push({ x, y, kind });
}

export function addRail(b: TrackBuilder, kind: RailKind, x0: number, x1: number, y0: number, y1 = y0): Rail {
  const rail: Rail = { id: nextId(b), kind, x0, x1, y0, y1 };
  b.track.rails.push(rail);
  return rail;
}

/** `n` coins over the ground between `x0` and `x1` (skipping gaps). */
export function coinRow(b: TrackBuilder, x0: number, x1: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
    const gy = groundYAt(b.track, x);
    if (gy === null) continue;
    b.rowCoinIds.push(addPickup(b, { kind: 'coin', x, y: gy - COIN_LIFT }));
  }
}

/** `n` coins tracing a full-hold jump taken at `lipX` from ground height `lipY` at `speed`. */
export function coinArc(b: TrackBuilder, lipX: number, lipY: number, n: number, speed = b.speed): void {
  const startY = lipY - CAR_HALF_H;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (0.55 * i) / Math.max(1, n - 1);
    addPickup(b, { kind: 'coin', x: lipX + speed * t, y: startY + jumpOffset(t) });
  }
}

/** The highest point of a full jump from `lipX`/`lipY` at `speed` (for letters on risky arcs). */
export function arcApex(lipX: number, lipY: number, speed: number): { x: number; y: number } {
  const t = -JUMP_VELOCITY / GRAVITY;
  return { x: lipX + speed * t, y: lipY - CAR_HALF_H + jumpOffset(t) - 6 };
}

/**
 * The secret branch for a Golden Flaviane Mug: a short upper rail over ground at `x` with the mug floating
 * high above it, so it takes a climb onto the rail and a second jump.
 */
export function secretGolden(b: TrackBuilder, x: number): void {
  const gy = groundYAt(b.track, x) ?? b.y;
  const y = gy - UPPER_CLEARANCE;
  addRail(b, 'upper', x, x + 110, y);
  addPickup(b, { kind: 'golden', x: x + 70, y: y - 60 });
}

/** Places the chunk's letter at `spot` when the options carry one. */
function placeLetter(b: TrackBuilder, opts: ChunkOptions, spot: { x: number; y: number }): void {
  if (opts.letter) addPickup(b, { kind: 'letter', letter: opts.letter, x: spot.x, y: spot.y });
}

function maybeBuddy(b: TrackBuilder, opts: ChunkOptions, x: number): void {
  if (!opts.buddy) return;
  const gy = groundYAt(b.track, x) ?? b.y;
  addPickup(b, { kind: 'buddy', x, y: gy - CAR_HALF_H });
}

/** Chase rides sprinkle a `+` barrel at the start of every chunk so the countdown never starves. */
function maybeChasePlus(b: TrackBuilder, x: number): void {
  if (!b.gimmicks.has('chase')) return;
  const gy = groundYAt(b.track, x) ?? b.y;
  addPickup(b, { kind: 'chase', sign: 1, x, y: gy - CAR_HALF_H });
}

function addVent(b: TrackBuilder, x: number, offset: number): void {
  const y = groundYAt(b.track, x) ?? b.y;
  b.track.vents.push({
    id: nextId(b),
    x,
    y,
    offset: ((offset % FLAME_CYCLE_SEC) + FLAME_CYCLE_SEC) % FLAME_CYCLE_SEC,
  });
}

function addBarrel(b: TrackBuilder, x: number): void {
  const y = groundYAt(b.track, x) ?? b.y;
  b.track.barrels.push({ id: nextId(b), spawnX: x, x, y, spin: 0, active: false, done: false });
}

function addGate(b: TrackBuilder, x: number, open = false): number {
  const id = nextId(b);
  b.track.gates.push({ id, x, y: groundYAt(b.track, x) ?? b.y, open, initialOpen: open, smashed: false });
  return id;
}

/** A gap with a coin arc and a warning sign; returns the lip. */
function hop(b: TrackBuilder, width: number, dy = 0, coins = 5, speed = b.speed): { x: number; y: number } {
  const lip = { x: b.x, y: b.y };
  addSign(b, lip.x - 50, 'gap');
  gap(b, width, dy);
  coinArc(b, lip.x, lip.y, coins, speed);
  return lip;
}

// ---------------------------------------------------------------------------------------------------------
// The 12 chunk recipes
// ---------------------------------------------------------------------------------------------------------

/** Rolling hills, a little kicker gap and coins along the rails. */
function warmupHills(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 30);
  flat(b, 80);
  coinRow(b, x0 + 10, x0 + 70, 4);
  maybeBuddy(b, o, x0 + 50);
  const hillStart = b.x;
  hill(b, 180, -30, 18);
  coinRow(b, hillStart + 15, hillStart + 165, 6);
  placeLetter(b, o, arcApex(hillStart + 120, groundYAt(b.track, hillStart + 120) ?? b.y, b.speed));
  const downStart = b.x;
  hill(b, 180, 30, 10);
  coinRow(b, downStart + 15, downStart + 165, 6);
  ramp(b, 70, -18);
  hop(b, 40 + 10 * i, 18, 4);
  const end = b.x;
  flat(b, 140);
  coinRow(b, end + 10, end + 130, 5);
  if (o.golden) secretGolden(b, end + 20);
}

/** A run of gaps that grow wider, each with a coin arc; the letter sits above the widest arc. */
function gapHops(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const widths = [52, 66, 80, 72].slice(0, i >= 2 ? 4 : 3).map((w) => w + 6 * i);
  maybeChasePlus(b, b.x + 30);
  maybeBuddy(b, o, b.x + 40);
  let widest = { x: 0, y: 0, w: 0 };
  for (const w of widths) {
    const start = b.x;
    flat(b, 72);
    coinRow(b, start + 12, start + 50, 3);
    const lip = hop(b, w, 0, 5);
    if (w > widest.w) widest = { ...lip, w };
  }
  const end = b.x;
  flat(b, 120);
  coinRow(b, end + 10, end + 60, 2);
  placeLetter(b, o, arcApex(widest.x, widest.y, b.speed));
  if (o.golden) secretGolden(b, end + 5);
}

/** Climb, launch over a gap and plunge to a much lower landing. */
function bigDrop(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 30);
  flat(b, 60);
  coinRow(b, x0 + 10, x0 + 50, 3);
  maybeBuddy(b, o, x0 + 40);
  const rampStart = b.x;
  ramp(b, 130, -(40 + 10 * i));
  coinRow(b, rampStart + 10, rampStart + 120, 5);
  flat(b, 24);
  const lip = hop(b, 70 + 10 * i, 70 + 10 * i, 6);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  const downStart = b.x;
  hill(b, 160, 20);
  coinRow(b, downStart + 15, downStart + 150, 5);
  const end = b.x;
  flat(b, 130);
  coinRow(b, end + 10, end + 80, 4);
  if (o.golden) secretGolden(b, end + 10);
}

/** Green ✔ barrels (jump into them) open the gate; red ✖ barrels shut it again. */
function gatePuzzle(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('gates')) {
    gapHops(b, o, i);
    return;
  }
  maybeChasePlus(b, b.x + 20);
  maybeBuddy(b, o, b.x + 30);
  const count = i >= 1 ? 2 : 1;
  let letterSpot = { x: 0, y: 0 };
  for (let g = 0; g < count; g++) {
    const xs = b.x;
    flat(b, 240);
    const gy = b.y;
    addSign(b, xs + 10, 'gate');
    const gateId = addGate(b, xs + 232);
    coinRow(b, xs + 15, xs + 35, 2);
    if (g === 0) {
      // Jump into the green barrel, then hop over the red one rolling on the line.
      addPickup(b, { kind: 'switch', action: 'open', gateId, x: xs + 60, y: gy - 44 });
      addPickup(b, { kind: 'switch', action: 'close', gateId, x: xs + 200, y: gy - CAR_HALF_H });
      coinArc(b, xs + 160, gy, 4);
      letterSpot = arcApex(xs + 10, gy, b.speed);
    } else {
      // Ride straight through the green one; don't jump into the red one hanging above.
      addPickup(b, { kind: 'switch', action: 'open', gateId, x: xs + 80, y: gy - CAR_HALF_H });
      addPickup(b, { kind: 'switch', action: 'close', gateId, x: xs + 150, y: gy - 50 });
      coinRow(b, xs + 110, xs + 190, 4);
    }
  }
  const hillStart = b.x;
  hill(b, 140, i % 2 === 0 ? -20 : 20, 8);
  coinRow(b, hillStart + 10, hillStart + 130, 5);
  const end = b.x;
  flat(b, 120);
  coinRow(b, end + 10, end + 60, 3);
  placeLetter(b, o, letterSpot);
  if (o.golden) secretGolden(b, end + 5);
}

/** A gap too wide to jump under an overhead rail: latch on, ride upside-down, drop back down. */
function ceilingFlip(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('ceiling')) {
    bigDrop(b, o, i);
    return;
  }
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  flat(b, 110);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 20, 'ceiling');
  const groundY = b.y;
  const gapStart = b.x;
  const width = 190 + 30 * i;
  gap(b, width, 0);
  const ceilY = groundY - CEILING_CLEARANCE;
  addRail(b, 'ceiling', x0 + 50, gapStart + width + 70, ceilY);
  for (let k = 0; k < 8; k++) {
    const x = gapStart + 10 + ((width - 20) * k) / 7;
    if (k === 4 && o.letter) placeLetter(b, o, { x, y: ceilY + CAR_HALF_H + 1 });
    else addPickup(b, { kind: 'coin', x, y: ceilY + CAR_HALF_H + 1 });
  }
  const end = b.x;
  flat(b, 170);
  coinRow(b, end + 90, end + 160, 3);
  const hillStart = b.x;
  hill(b, 130, -15, 10);
  coinRow(b, hillStart + 10, hillStart + 120, 4);
  if (o.golden) secretGolden(b, end + 85);
}

/** High/low split: a one-way upper rail with dense coins over a gappy low line. */
function splitShortcut(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('splits')) {
    gapHops(b, o, i);
    return;
  }
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 10, 'split');
  flat(b, 150);
  const groundY = b.y;
  coinRow(b, x0 + 10, x0 + 40, 2);
  const railY0 = groundY - UPPER_CLEARANCE;
  const upper = addRail(b, 'upper', x0 + 70, x0 + 540, railY0, railY0 - 6);
  addBarrel(b, x0 + 140);
  hop(b, 60 + 8 * i, 0, 3);
  flat(b, 100);
  hop(b, 60 + 8 * i, 0, 3);
  flat(b, 260);
  for (let k = 0; k < 12; k++) {
    const x = upper.x0 + 30 + ((upper.x1 - upper.x0 - 60) * k) / 11;
    addPickup(b, { kind: 'coin', x, y: railY(upper, x) - CAR_HALF_H - 2 });
  }
  placeLetter(b, o, { x: upper.x1 - 12, y: railY(upper, upper.x1) - CAR_HALF_H - 2 });
  if (o.golden) {
    const hx = upper.x0 + 180;
    const hy = railY(upper, hx) - UPPER_CLEARANCE;
    addRail(b, 'upper', hx, hx + 100, hy);
    addPickup(b, { kind: 'golden', x: hx + 60, y: hy - CAR_HALF_H - 2 });
  }
  const end = b.x;
  flat(b, 60);
  coinRow(b, end - 40, end + 50, 3);
}

/** Timed flame vents (staggered); with `ceiling` an overhead rail lets you hang over the fire. */
function flameRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('flames')) {
    barrelGauntlet(b, o, i);
    return;
  }
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  maybeBuddy(b, o, x0 + 30);
  flat(b, 80);
  coinRow(b, x0 + 10, x0 + 70, 4);
  addSign(b, x0 + 40, 'flame');
  const count = 3 + (i >= 2 ? 1 : 0);
  const ventXs: number[] = [];
  for (let k = 0; k < count; k++) {
    const xs = b.x;
    flat(b, 160);
    ventXs.push(xs + 90);
    addVent(b, xs + 90, k * 1.15 + i * 0.4);
    coinRow(b, xs + 15, xs + 55, 3);
  }
  const gy = b.y;
  placeLetter(b, o, { x: ventXs[1], y: gy - 84 });
  if (b.gimmicks.has('ceiling')) {
    const ceilY = gy - CEILING_CLEARANCE;
    const rail = addRail(b, 'ceiling', ventXs[0] - 110, ventXs[ventXs.length - 1] + 80, ceilY);
    for (let k = 0; k < 6; k++) {
      const x = rail.x0 + 40 + ((rail.x1 - rail.x0 - 80) * k) / 5;
      addPickup(b, { kind: 'coin', x, y: ceilY + CAR_HALF_H + 1 });
    }
  }
  const end = b.x;
  flat(b, 130);
  coinRow(b, end + 10, end + 70, 4);
  if (o.golden) secretGolden(b, end + 10);
}

/** Boost strips launch the car over gaps too wide for cruising speed. */
function boostSprint(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('boosts')) {
    gapHops(b, o, i);
    return;
  }
  const boosted = b.speed * BOOST_PAD_MULT;
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  maybeBuddy(b, o, x0 + 30);
  flat(b, 60);
  coinRow(b, x0 + 10, x0 + 50, 3);
  addSign(b, x0 + 20, 'boost');
  flat(b, 80, 'boost');
  const lip = hop(b, 130 + 10 * i, 10, 6, boosted);
  placeLetter(b, o, arcApex(lip.x, lip.y, boosted));
  const mid = b.x;
  flat(b, 80);
  coinRow(b, mid + 10, mid + 70, 3);
  const hillStart = b.x;
  hill(b, 120, -20, 6);
  coinRow(b, hillStart + 10, hillStart + 110, 4);
  flat(b, 60, 'boost');
  ramp(b, 60, -20);
  hop(b, 120, 30, 6, boosted);
  const end = b.x;
  flat(b, 130);
  coinRow(b, end + 10, end + 70, 3);
  if (o.golden) secretGolden(b, end + 5);
}

/** Small barrels roll down at the car: jump over or stomp them (Heavy smashes through). */
function barrelGauntlet(b: TrackBuilder, o: ChunkOptions, i: number): void {
  maybeChasePlus(b, b.x + 20);
  maybeBuddy(b, o, b.x + 30);
  addSign(b, b.x + 30, 'barrel');
  const count = 3 + i;
  let letterSpot = { x: 0, y: 0 };
  for (let k = 0; k < count; k++) {
    const xs = b.x;
    flat(b, 150);
    coinRow(b, xs + 10, xs + 60, 3);
    addBarrel(b, xs + 140);
    if (k === 1) letterSpot = { x: xs + 110, y: b.y - 84 };
    const hs = b.x;
    hill(b, 100, k % 2 === 0 ? -15 : 15, 6);
    coinRow(b, hs + 20, hs + 80, 3);
  }
  const end = b.x;
  flat(b, 120);
  placeLetter(b, o, letterSpot);
  if (o.golden) secretGolden(b, end + 5);
}

/** A wide gap crossed by bouncing on floating pads (each bounce re-centers the speed). */
function bounceChain(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  flat(b, 90);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 40);
  const count = 3 + (i >= 2 ? 1 : 0);
  const groundY = b.y;
  const lipX = b.x;
  const padTop = groundY - 16;
  const firstX = lipX + b.speed * jumpLandTime(-16);
  const bounceDx = b.speed * jumpLandTime(0, BOUNCE_VELOCITY);
  const pads: number[] = [];
  for (let k = 0; k < count; k++) pads.push(firstX + k * bounceDx);
  const last = pads[pads.length - 1];
  const landX = last + b.speed * jumpLandTime(16, BOUNCE_VELOCITY);
  const width = landX - 34 - lipX;
  addSign(b, lipX - 50, 'gap');
  gap(b, width, 0);
  coinArc(b, lipX, groundY, 4);
  for (const [k, x] of pads.entries()) {
    b.track.bumpers.push({
      id: nextId(b),
      x,
      y: padTop + BUMPER_HEIGHT / 2,
      width: k === 0 ? BUMPER_WIDTH + 20 : BUMPER_WIDTH,
      speed: b.speed,
    });
    const startY = padTop - CAR_HALF_H;
    for (let c = 0; c < 4; c++) {
      const t = 0.12 + (0.5 * c) / 3;
      const cx = x + b.speed * t;
      const cy = startY + jumpOffset(t, BOUNCE_VELOCITY);
      if (k === 1 && c === 2 && o.letter) placeLetter(b, o, { x: cx, y: cy - 16 });
      addPickup(b, { kind: 'coin', x: cx, y: cy });
    }
  }
  const end = b.x;
  flat(b, 140);
  coinRow(b, end + 30, end + 120, 4);
  if (o.golden) secretGolden(b, end + 20);
}

/** The villain's strip: grab `+` barrels, hop over `-` barrels. */
function chaseStrip(b: TrackBuilder, o: ChunkOptions, i: number): void {
  if (!b.gimmicks.has('chase')) {
    barrelGauntlet(b, o, i);
    return;
  }
  const x0 = b.x;
  maybeBuddy(b, o, x0 + 20);
  flat(b, 90);
  addPickup(b, { kind: 'chase', sign: 1, x: x0 + 50, y: b.y - CAR_HALF_H });
  coinRow(b, x0 + 65, x0 + 85, 2);
  const m1 = b.x;
  flat(b, 130);
  addPickup(b, { kind: 'chase', sign: -1, x: m1 + 80, y: b.y - CAR_HALF_H });
  coinArc(b, m1 + 45, b.y, 4);
  const hs = b.x;
  hill(b, 150, -20, 10);
  coinRow(b, hs + 10, hs + 50, 2);
  const airY = (groundYAt(b.track, hs + 100) ?? b.y) - 46;
  addPickup(b, { kind: 'chase', sign: 1, x: hs + 100, y: airY });
  placeLetter(b, o, { x: hs + 110, y: airY - 38 });
  hop(b, 60 + 6 * i, 0, 4);
  const m2 = b.x;
  flat(b, 150);
  addPickup(b, { kind: 'chase', sign: 1, x: m2 + 40, y: b.y - CAR_HALF_H });
  coinRow(b, m2 + 60, m2 + 90, 2);
  if (i >= 2) addPickup(b, { kind: 'chase', sign: -1, x: m2 + 125, y: b.y - CAR_HALF_H });
  const end = b.x;
  flat(b, 110);
  coinRow(b, end + 10, end + 70, 4);
  if (o.golden) secretGolden(b, end + 5);
}

/** A remix of everything the ride's gimmicks allow, ending on a long coin run. */
function finaleCombo(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  maybeBuddy(b, o, x0 + 30);
  flat(b, 70);
  coinRow(b, x0 + 10, x0 + 60, 3);
  const lip = hop(b, 70 + 6 * i, 0, 5);
  let letterSpot = arcApex(lip.x, lip.y, b.speed);
  if (b.gimmicks.has('gates')) {
    const xs = b.x;
    flat(b, 210);
    addSign(b, xs + 10, 'gate');
    const gateId = addGate(b, xs + 170);
    addPickup(b, { kind: 'switch', action: 'open', gateId, x: xs + 60, y: b.y - CAR_HALF_H });
    coinRow(b, xs + 90, xs + 150, 3);
  }
  if (b.gimmicks.has('ceiling')) {
    const xs = b.x;
    flat(b, 90);
    const gy = b.y;
    const gs = b.x;
    gap(b, 180, 0);
    const ceilY = gy - CEILING_CLEARANCE;
    addRail(b, 'ceiling', xs + 40, gs + 250, ceilY);
    for (let k = 0; k < 5; k++)
      addPickup(b, { kind: 'coin', x: gs + 20 + k * 35, y: ceilY + CAR_HALF_H + 1 });
    letterSpot = { x: gs + 72, y: ceilY + CAR_HALF_H + 14 };
    flat(b, 100);
  }
  if (b.gimmicks.has('boosts')) {
    flat(b, 70, 'boost');
    hop(b, 130, 0, 5, b.speed * BOOST_PAD_MULT);
    flat(b, 60);
  }
  if (b.gimmicks.has('flames')) {
    const xs = b.x;
    flat(b, 300);
    addSign(b, xs + 10, 'flame');
    addVent(b, xs + 110, 0.6);
    addVent(b, xs + 230, 2.3);
    coinRow(b, xs + 150, xs + 190, 2);
  }
  const bx = b.x;
  flat(b, 170);
  addBarrel(b, bx + 160);
  coinRow(b, bx + 10, bx + 70, 3);
  const h1 = b.x;
  hill(b, 160, -20, 10);
  coinRow(b, h1 + 10, h1 + 150, 5);
  const h2 = b.x;
  hill(b, 160, 20, 6);
  coinRow(b, h2 + 10, h2 + 150, 5);
  const end = b.x;
  flat(b, 140);
  coinRow(b, end + 10, end + 130, 5);
  placeLetter(b, o, letterSpot);
  if (o.golden) secretGolden(b, end + 10);
}

const CHUNK_BUILDERS: Readonly<Record<ChunkKind, (b: TrackBuilder, o: ChunkOptions, i: number) => void>> = {
  warmup_hills: warmupHills,
  gap_hops: gapHops,
  big_drop: bigDrop,
  gate_puzzle: gatePuzzle,
  ceiling_flip: ceilingFlip,
  split_shortcut: splitShortcut,
  flame_run: flameRun,
  boost_sprint: boostSprint,
  barrel_gauntlet: barrelGauntlet,
  bounce_chain: bounceChain,
  chase_strip: chaseStrip,
  finale_combo: finaleCombo,
};

/** Every chunk recipe name, in spec order. */
export const CHUNK_KINDS = Object.keys(CHUNK_BUILDERS) as ChunkKind[];

/** Appends one chunk recipe at the builder's cursor. Chunks needing a gimmick the ride lacks fall back. */
export function appendChunk(b: TrackBuilder, spec: ChunkSpec): void {
  const intensity = Math.max(0, Math.min(2, Math.round(spec.intensity ?? 1)));
  CHUNK_BUILDERS[spec.kind](b, spec, intensity);
}

// ---------------------------------------------------------------------------------------------------------
// Whole rides
// ---------------------------------------------------------------------------------------------------------

/** The lift hill the car clacks up at the start, then the first drop. */
export function appendPrologue(b: TrackBuilder): void {
  b.y = 250;
  ramp(b, 80, -32);
  hill(b, 150, 42);
  flat(b, 90);
  b.track.startX = 16;
}

/** Coin target band for campaign rides (the spec allows 140–175). */
export const COIN_MIN = 150;
export const COIN_MAX = 170;

/** Tops up or trims plain ground-row coins so the ride lands inside [`min`, `max`]. */
export function balanceCoins(b: TrackBuilder, min = COIN_MIN, max = COIN_MAX): void {
  const coins = () => b.track.pickups.filter((p) => p.kind === 'coin').length;
  let count = coins();
  if (count > max) {
    const drop = new Set<number>();
    const rows = [...b.rowCoinIds];
    for (let k = rows.length - 1; k >= 0 && count - drop.size > max; k -= 2) drop.add(rows[k]);
    for (let k = rows.length - 2; k >= 0 && count - drop.size > max; k -= 2) drop.add(rows[k]);
    b.track.pickups = b.track.pickups.filter((p) => !drop.has(p.id));
    count = coins();
  }
  if (count < min) {
    const busy = (x: number) =>
      b.track.pickups.some((p) => Math.abs(p.x - x) < 16) ||
      b.track.gates.some((g) => Math.abs(g.x - x) < 30) ||
      b.track.vents.some((v) => Math.abs(v.x - x) < 40) ||
      b.track.barrels.some((r) => Math.abs(r.spawnX - x) < 30);
    const start = b.track.startX + 260;
    const end = b.track.finishX ?? b.x;
    for (let x = start; x < end && count < min; x += 22) {
      const seg = segmentAt(b.track.segments, x);
      if (seg?.kind !== 'flat' || busy(x)) continue;
      addPickup(b, { kind: 'coin', x, y: segmentY(seg, x) - COIN_LIFT });
      count++;
    }
  }
}

/** Builds a campaign ride: lift hill, chunks with the photo checkpoint halfway, finish arch and run-out. */
export function buildLevelTrack(level: LevelSpec): Track {
  const b = createBuilder(level.gimmicks, level.baseSpeed);
  appendPrologue(b);
  const checkpointAt = Math.ceil(level.chunks.length / 2);
  for (const [index, spec] of level.chunks.entries()) {
    if (index === checkpointAt) {
      const cx = b.x;
      flat(b, 100);
      b.track.checkpointX = cx + 50;
    }
    appendChunk(b, spec);
  }
  const fx = b.x;
  flat(b, 140);
  b.track.finishX = fx + 70;
  flat(b, 700);
  balanceCoins(b);
  return b.track;
}

/** Chunks Endless Coaster streams (no race, chase or dark), and the gimmicks it allows. */
export const ENDLESS_CHUNKS: readonly ChunkKind[] = [
  'warmup_hills',
  'gap_hops',
  'big_drop',
  'gate_puzzle',
  'ceiling_flip',
  'split_shortcut',
  'flame_run',
  'boost_sprint',
  'barrel_gauntlet',
  'bounce_chain',
];
export const ENDLESS_GIMMICKS: readonly GimmickId[] = ['gates', 'ceiling', 'flames', 'boosts', 'splits'];

/** Picks the next Endless chunk; never the same kind twice in a row. */
export function nextEndlessChunk(
  rng: { rngState: number },
  previous: ChunkKind | null,
  meters: number,
): ChunkSpec {
  const pool = ENDLESS_CHUNKS.filter((kind) => kind !== previous);
  const kind = meters < 60 ? 'warmup_hills' : pick(rng, pool);
  const intensity = Math.min(2, Math.floor(meters / 450) + (random(rng) < 0.3 ? 1 : 0));
  return { kind, intensity };
}
