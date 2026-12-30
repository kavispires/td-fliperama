import {
  BARRICADE_HEIGHT,
  BEAT_SEC,
  BEATS_PER_BAR,
  BOOST_PAD_MULT,
  BOUNCE_VELOCITY,
  BUMPER_HEIGHT,
  BUMPER_WIDTH,
  CAR_HALF_H,
  CEILING_CLEARANCE,
  COIN_LIFT,
  DRIFTER_HOVER,
  ENEMY_HALF_H,
  ENEMY_SPEED_FACTORS,
  FIXED_DT,
  FLAME_CYCLE_SEC,
  GRAVITY,
  JUMP_VELOCITY,
  LIFT_LONG_SEC,
  LIFT_LONG_SPEED,
  LIFT_SEC,
  LIFT_SPEED,
  MAX_FALL_SPEED,
  MYSTERY_BOX_HALF,
  PX_PER_METER,
  TOSS_SEC,
  TRACK_MAX_Y,
  TRACK_MIN_Y,
  UPPER_CLEARANCE,
} from './constants';
import { pick, random, shuffle } from './prng';
import type {
  BeatColor,
  BeatState,
  CalloutId,
  CannonInit,
  ChunkKind,
  ChunkOptions,
  ChunkSpec,
  EnemyKind,
  FriendId,
  GimmickId,
  LevelSpec,
  Pendulum,
  Pickup,
  PowerUpId,
  Rail,
  RailKind,
  Segment,
  SignKind,
  ThemeId,
  Track,
  WallKind,
} from './types';

/*
 * Piecewise track: a contiguous list of main-line segments plus auxiliary rails and entities. Rides are built
 * by chaining parameterized chunk recipes (`appendChunk`), one family per headline mechanic; Endless keeps
 * appending them as the car goes.
 */

/** Below the lowest ground a car is lost. */
export const DEATH_Y = TRACK_MAX_Y + 90;
/** How far below the track a cannon chasm's catch ramp starts (well above `DEATH_Y`). */
const CATCH_RAMP_DEPTH = 56;

/** Chunk text for `ch(kind, opts)` in level recipes. */
export function ch(kind: ChunkKind, opts: ChunkOptions = {}): ChunkSpec {
  return { kind, ...opts };
}

// ---------------------------------------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------------------------------------

/** The segment covering `x` (binary search; segments are contiguous and sorted), or null off the track. */
export function segmentAt(segments: readonly Segment[], x: number): Segment | null {
  const index = segmentIndexAt(segments, x);
  return index < 0 ? null : segments[index];
}

/** Index of the segment covering `x`, or -1. */
export function segmentIndexAt(segments: readonly Segment[], x: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = segments[mid];
    if (x < seg.x0) hi = mid - 1;
    else if (x >= seg.x1) lo = mid + 1;
    else return mid;
  }
  return -1;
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

/** A piston rail's vertical offset at ride time `time` (0 for still rails). */
export function railBob(rail: Rail, time: number): number {
  const bob = rail.bob;
  return bob ? bob.amp * Math.sin((2 * Math.PI * time) / bob.period + bob.phase) : 0;
}

/** A rail's height at `x` (clamped to its ends) at ride time `time` (pistons move; pass `state.time`). */
export function railY(rail: Rail, x: number, time = 0): number {
  const t = rail.x1 > rail.x0 ? Math.min(1, Math.max(0, (x - rail.x0) / (rail.x1 - rail.x0))) : 0;
  return rail.y0 + (rail.y1 - rail.y0) * t + railBob(rail, time);
}

/** The beat-flip clock at ride time `time`: 4 beats per bar, pink solid on even bars, cyan on odd ones. */
export function beatAt(time: number): BeatState {
  const index = Math.floor(Math.max(0, time) / BEAT_SEC);
  const bar = Math.floor(index / BEATS_PER_BAR);
  return { beat: index % BEATS_PER_BAR, bar, solid: bar % 2 === 0 ? 'pink' : 'cyan' };
}

/** False while a beat-flip rail is a ghost (the car falls through it). */
export function railSolid(rail: Rail, time: number): boolean {
  return !rail.beat || beatAt(time).solid === rail.beat;
}

/** Rails of `kind` spanning `x`. */
export function railsAt(track: Pick<Track, 'rails'>, x: number, kind: RailKind): Rail[] {
  return track.rails.filter((rail) => rail.kind === kind && x >= rail.x0 && x <= rail.x1);
}

/** Where a pendulum's bob is at ride time `time`. */
export function pendulumBob(p: Pendulum, time: number): { x: number; y: number; angle: number } {
  const angle = p.amp * Math.sin((2 * Math.PI * time) / p.period + p.phase);
  return { x: p.pivotX + p.length * Math.sin(angle), y: p.pivotY + p.length * Math.cos(angle), angle };
}

/** Center height of a full-hold jump `t` seconds after take-off, relative to the take-off center (negative = up). */
export function jumpOffset(t: number, velocity = JUMP_VELOCITY): number {
  return velocity * t + 0.5 * GRAVITY * t * t;
}

/** Seconds until a full jump (launched at `velocity`) comes back down to `drop` px below its start. */
export function jumpLandTime(drop: number, velocity = JUMP_VELOCITY): number {
  return (-velocity + Math.sqrt(velocity * velocity + 2 * GRAVITY * drop)) / GRAVITY;
}

/**
 * The flight of a cannon shot (power px/s at `angle`), integrated exactly like the simulation's airborne step.
 * Returns offsets from the muzzle until the car has fallen `drop` px below it.
 */
export function cannonPath(power: number, angle: number, drop = 0): { x: number; y: number }[] {
  const speed = power * Math.cos(angle);
  let vy = power * Math.sin(angle);
  let x = 0;
  let y = 0;
  const points: { x: number; y: number }[] = [];
  for (let step = 0; step < 600; step++) {
    vy = Math.min(MAX_FALL_SPEED, vy + GRAVITY * FIXED_DT);
    x += speed * FIXED_DT;
    y += vy * FIXED_DT;
    points.push({ x, y });
    if (vy > 0 && y >= drop) break;
  }
  return points;
}

/** Horizontal distance a cannon shot covers before falling back to `drop` px below the muzzle. */
export function cannonRange(power: number, angle: number, drop = 0): number {
  const path = cannonPath(power, angle, drop);
  return path[path.length - 1].x;
}

/** The launch power that carries a shot at `angle` exactly `range` px (bisection). */
export function cannonPowerFor(range: number, angle: number, drop = 0): number {
  let lo = 60;
  let hi = 1600;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (cannonRange(mid, angle, drop) < range) lo = mid;
    else hi = mid;
  }
  return hi;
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
  /** The ride's headline mechanic (null in Endless). */
  gimmick: GimmickId | null;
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
    enemies: [],
    walls: [],
    cannons: [],
    pendulums: [],
    crumbles: [],
    updrafts: [],
    switches: [],
    raidZones: [],
    themeZones: [],
    callouts: [],
    startX: 16,
    liftStartX: 16,
    liftEndX: 16,
    crestX: 16,
    checkpointX: null,
    finishX: null,
    deathY: DEATH_Y,
    length: 0,
  };
}

export function createBuilder(gimmick: GimmickId | null, speed: number, track = emptyTrack()): TrackBuilder {
  return { track, x: track.length, y: 250, nextId: 1, speed, gimmick, rowCoinIds: [] };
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

export function addRail(
  b: TrackBuilder,
  kind: RailKind,
  x0: number,
  x1: number,
  y0: number,
  y1 = y0,
  extra: Partial<Pick<Rail, 'lane' | 'fast' | 'beat' | 'bob'>> = {},
): Rail {
  const rail: Rail = { id: nextId(b), kind, x0, x1, y0, y1, ...extra };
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

/** `n` coins riding along a rail (collected by riding it). */
function railCoins(b: TrackBuilder, rail: Rail, n: number, margin = 20): void {
  for (let k = 0; k < n; k++) {
    const x = rail.x0 + margin + ((rail.x1 - rail.x0 - 2 * margin) * k) / Math.max(1, n - 1);
    addPickup(b, { kind: 'coin', x, y: railY(rail, x) - CAR_HALF_H - 2 });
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
  if (b.gimmick !== 'chase') return;
  const gy = groundYAt(b.track, x) ?? b.y;
  addPickup(b, { kind: 'chase', sign: 1, x, y: gy - CAR_HALF_H });
}

/** A ride-through power barrel on the ground at `x` (or the next solid ground after it). */
export function addPowerBarrel(b: TrackBuilder, x: number, power: PowerUpId): void {
  for (let px = x; px < x + 200; px += 10) {
    const gy = groundYAt(b.track, px);
    if (gy === null) continue;
    addPickup(b, { kind: 'power', power, x: px, y: gy - CAR_HALF_H });
    return;
  }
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

/**
 * A parked enemy at `x`. Ground enemies sit on the main line (or on `railY` for the Twin Rails top lane);
 * drifters hover `DRIFTER_HOVER` above the ground, high enough for the car to ride under.
 */
export function addEnemy(b: TrackBuilder, kind: EnemyKind, x: number, onRailY?: number): number {
  const gy = groundYAt(b.track, x) ?? b.y;
  const lane = onRailY !== undefined ? 'upper' : 'ground';
  const y = kind === 'drifter' ? gy - DRIFTER_HOVER : (onRailY !== undefined ? onRailY : gy) - ENEMY_HALF_H;
  const id = nextId(b);
  b.track.enemies.push({
    id,
    kind,
    baseX: x,
    baseY: y,
    x,
    y,
    vy: 0,
    speedFactor: ENEMY_SPEED_FACTORS[kind],
    lane,
    baseLane: lane,
    activated: false,
    defeated: false,
    airborne: false,
    angle: 0,
    tossTimer: kind === 'tosser' ? TOSS_SEC * 0.5 : 0,
    tosses: 0,
    tumble: null,
  });
  return id;
}

/** A wall standing at `x` on height `y` (ground when omitted). */
export function addWall(b: TrackBuilder, kind: WallKind, x: number, height: number, y?: number): number {
  const id = nextId(b);
  b.track.walls.push({ id, kind, x, y: y ?? groundYAt(b.track, x) ?? b.y, height, broken: false });
  return id;
}

export function addCannon(b: TrackBuilder, init: CannonInit): number {
  const id = nextId(b);
  b.track.cannons.push({ id, ...init });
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

/** Plain flat run-out at the end of a chunk with a few coins and the optional secret golden branch. */
function chunkEnd(b: TrackBuilder, o: ChunkOptions, len = 130, coins = 4): void {
  const end = b.x;
  flat(b, len);
  coinRow(b, end + 10, end + Math.min(len - 10, 90), coins);
  if (o.golden) secretGolden(b, end + 8);
}

// ---------------------------------------------------------------------------------------------------------
// Staple chunks (any park)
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
  chunkEnd(b, o, 140, 5);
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
  placeLetter(b, o, arcApex(widest.x, widest.y, b.speed));
  chunkEnd(b, o, 120, 2);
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
  chunkEnd(b, o, 130, 4);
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
  placeLetter(b, o, letterSpot);
  chunkEnd(b, o, 120, 2);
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
  chunkEnd(b, o, 140, 4);
}

/** Boost strips launch the car over gaps too wide for cruising speed. */
function boostSprint(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const boosted = b.speed * BOOST_PAD_MULT;
  const x0 = b.x;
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
  chunkEnd(b, o, 130, 3);
}

/** The big finish: a long rolling coin run with a last hop before the arch. */
function finaleRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  maybeBuddy(b, o, x0 + 30);
  flat(b, 70);
  coinRow(b, x0 + 10, x0 + 60, 3);
  const lip = hop(b, 64 + 6 * i, 0, 5);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  const h1 = b.x;
  hill(b, 160, -20, 10);
  coinRow(b, h1 + 10, h1 + 150, 5);
  const h2 = b.x;
  hill(b, 160, 20, 6);
  coinRow(b, h2 + 10, h2 + 150, 5);
  chunkEnd(b, o, 140, 5);
}

/** Slow Rail Cruisers rolling the same way: catch up and bounce on them (first-ride enemies). */
function cruiserRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  maybeChasePlus(b, x0 + 20);
  flat(b, 90);
  coinRow(b, x0 + 10, x0 + 70, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'enemy');
  const count = 2 + i;
  for (let k = 0; k < count; k++) {
    const xs = b.x;
    flat(b, 170);
    addEnemy(b, i >= 2 && k === count - 1 ? 'spring_cruiser' : 'cruiser', xs + 100);
    coinRow(b, xs + 20, xs + 70, 3);
    const hs = b.x;
    hill(b, 120, k % 2 === 0 ? -16 : 16, 6);
    coinRow(b, hs + 20, hs + 100, 3);
  }
  const lip = hop(b, 56 + 8 * i, 0, 5);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  chunkEnd(b, o, 140, 4);
}

// ---------------------------------------------------------------------------------------------------------
// Signature chunks (one family per headline mechanic)
// ---------------------------------------------------------------------------------------------------------

/** One stretch of the Twin Rails layout. */
type TwinStep = {
  len: number;
  /** Ground height change over the step (ramps). */
  dy?: number;
  /** Top-lane height above the ground at the step's end (46 = one jump; 36 pinch; 52 widen). */
  off: number;
  /** A missing plank in the bottom lane (a 56 px gap in the middle) or in the top lane. */
  bottomGap?: boolean;
  topGap?: boolean;
  /** A wooden barricade in a lane, or a double-lane blocker (jump it from the top lane). */
  wall?: 'bottom' | 'top' | 'blocker';
  enemy?: 'bottom' | 'top';
  coins?: 'bottom' | 'top';
};

const TWIN_STEPS: readonly (readonly TwinStep[])[] = [
  [
    { len: 120, off: 46, coins: 'bottom' },
    { len: 140, dy: -16, off: 52, wall: 'bottom' },
    { len: 120, off: 46, coins: 'top' },
    { len: 140, dy: 16, off: 40, wall: 'top' },
    { len: 120, off: 46, enemy: 'bottom', coins: 'top' },
    { len: 120, off: 46, coins: 'bottom' },
  ],
  [
    { len: 120, off: 46, coins: 'top' },
    { len: 140, dy: -18, off: 40, bottomGap: true },
    { len: 130, off: 46, wall: 'top', coins: 'bottom' },
    { len: 130, dy: 18, off: 52, topGap: true, coins: 'bottom' },
    { len: 120, off: 46, enemy: 'top', coins: 'bottom' },
    { len: 120, off: 36, wall: 'bottom', coins: 'top' },
    { len: 120, off: 46, enemy: 'bottom' },
  ],
  [
    { len: 120, off: 46, coins: 'top', enemy: 'bottom' },
    { len: 140, dy: -18, off: 52, bottomGap: true, coins: 'top' },
    { len: 140, off: 46, wall: 'blocker' },
    { len: 130, dy: 18, off: 40, topGap: true, coins: 'bottom' },
    { len: 120, off: 46, enemy: 'top', wall: 'bottom' },
    { len: 120, off: 36, wall: 'top', coins: 'bottom' },
    { len: 140, off: 46, wall: 'blocker' },
    { len: 120, off: 46, coins: 'top' },
  ],
];

/**
 * Twin Rails: the main line plus a continuous top lane about one jump above it, waving to pinch and widen.
 * Jump up, Drop down; barricades, missing planks, cruisers and double-lane blockers (marked by a sign) make
 * you switch lanes. The golden mug sits on a short secret third rail above the top lane.
 */
function twinRails(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 80);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 40);
  const steps = TWIN_STEPS[i];
  let topStartY = b.y - 46;
  let letterSpot: { x: number; y: number } | null = null;
  let goldenDone = false;
  for (const [k, step] of steps.entries()) {
    const xs = b.x;
    const gy0 = b.y;
    if (step.bottomGap) {
      const side = (step.len - 56) / 2;
      if (step.dy) ramp(b, side, step.dy / 2);
      else flat(b, side);
      addSign(b, xs + 4, 'gap');
      gap(b, 56, 0);
      if (step.dy) ramp(b, side, step.dy / 2);
      else flat(b, side);
    } else if (step.dy) ramp(b, step.len, step.dy);
    else flat(b, step.len);
    const xe = b.x;
    const topEndY = b.y - step.off;
    const rail = { x0: xs, x1: xe, y0: topStartY, y1: topEndY };
    const yAt = (x: number) => rail.y0 + ((rail.y1 - rail.y0) * (x - xs)) / (xe - xs);
    if (step.topGap) {
      const mid = (xs + xe) / 2;
      addRail(b, 'upper', xs, mid - 30, rail.y0, yAt(mid - 30), { lane: 'twin' });
      addRail(b, 'upper', mid + 30, xe, yAt(mid + 30), rail.y1, { lane: 'twin' });
    } else addRail(b, 'upper', xs, xe, rail.y0, rail.y1, { lane: 'twin' });
    const wx = xs + step.len * 0.6;
    if (step.wall === 'bottom' || step.wall === 'blocker') {
      if (step.wall === 'blocker') addSign(b, xs - 30, 'blocker');
      const gyw = groundYAt(b.track, wx) ?? gy0;
      addWall(b, 'barricade', wx, step.wall === 'blocker' ? gyw - yAt(wx) : BARRICADE_HEIGHT, gyw);
    }
    if (step.wall === 'top' || step.wall === 'blocker')
      addWall(b, 'barricade', wx, BARRICADE_HEIGHT - 4, yAt(wx));
    if (step.enemy === 'bottom') addEnemy(b, 'cruiser', xs + 30);
    if (step.enemy === 'top') addEnemy(b, 'cruiser', xs + 30, yAt(xs + 30));
    if (step.coins === 'bottom') coinRow(b, xs + 15, step.bottomGap ? xs + 30 : xe - 15, 3);
    if (step.coins === 'top') {
      for (let c = 0; c < 4; c++) {
        const x = xs + 20 + ((step.len - 40) * c) / 3;
        if (step.wall && Math.abs(x - wx) < 24) continue;
        addPickup(b, { kind: 'coin', x, y: yAt(x) - CAR_HALF_H - 2 });
      }
    }
    if (!letterSpot && step.coins === 'top' && !step.wall)
      letterSpot = { x: xe - 10, y: yAt(xe - 10) - CAR_HALF_H - 2 };
    if (o.golden && !goldenDone && !step.wall && !step.topGap && k >= 2 && !step.dy) {
      goldenDone = true;
      const third = addRail(
        b,
        'upper',
        xs + 10,
        xs + 120,
        yAt(xs + 10) - UPPER_CLEARANCE,
        yAt(xs + 120) - UPPER_CLEARANCE,
        {
          lane: 'secret',
        },
      );
      addPickup(b, { kind: 'golden', x: xs + 80, y: railY(third, xs + 80) - CAR_HALF_H - 2 });
    }
    topStartY = topEndY;
  }
  placeLetter(b, o, letterSpot ?? { x: b.x - 40, y: b.y - 60 });
  const end = b.x;
  flat(b, 140);
  coinRow(b, end + 30, end + 110, 4);
  if (o.golden && !goldenDone) secretGolden(b, end + 8);
}

/** Green ✔ barrels (jump into them) open the gate; red ✖ barrels shut it again; tossers cruise ahead. */
function gatePuzzle(b: TrackBuilder, o: ChunkOptions, i: number): void {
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
      // Jump into the green barrel, then hop over the red one sitting on the line.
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
  if (i >= 1) {
    const ts = b.x;
    flat(b, 200);
    addSign(b, ts + 10, 'enemy');
    addEnemy(b, 'tosser', ts + 120);
    coinRow(b, ts + 20, ts + 80, 3);
  }
  placeLetter(b, o, letterSpot);
  chunkEnd(b, o, 120, 3);
}

/** Jungle gaps linked by Spring Cruisers and Pacing Drifters to chain stomps across for high arcs. */
function stompChain(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 100);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'enemy');
  const count = 3 + i;
  let letterSpot = { x: 0, y: 0 };
  for (let k = 0; k < count; k++) {
    const xs = b.x;
    flat(b, 150);
    const kind: EnemyKind = k % 2 === 0 ? 'spring_cruiser' : 'drifter';
    addEnemy(b, kind, xs + 40);
    coinRow(b, xs + 20, xs + 60, 2);
    // A high coin trail only a spring bounce reaches.
    for (let c = 0; c < 3; c++) addPickup(b, { kind: 'coin', x: xs + 110 + c * 22, y: b.y - 92 - c * 4 });
    const width = 58 + 8 * i + (k % 2) * 8;
    const lip = { x: b.x, y: b.y };
    if (o.bridged?.includes(k)) {
      flat(b, width);
      coinArc(b, lip.x, lip.y, 4, b.speed);
    } else hop(b, width, 0, 4);
    if (k === 1) letterSpot = arcApex(lip.x, lip.y, b.speed);
  }
  if (i >= 2) addEnemy(b, 'spiky', b.x + 60);
  placeLetter(b, o, letterSpot);
  // The spiky walks toward the next chunk's first gap: leave room to hop it and still react before the lip.
  chunkEnd(b, o, i >= 2 ? 240 : 140, 4);
}

/**
 * Barrel Cannons over a chasm too wide to jump: roll into the barrel at the lip. Intensity 0 auto-fires
 * through a coin ring; higher intensities rotate until Jump fires (any angle in the sweep clears the chasm).
 */
function cannonVault(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 130);
  coinRow(b, x0 + 10, x0 + 70, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 50, 'cannon');
  const lipX = b.x;
  const gy = b.y;
  const width = 200 + 40 * i;
  const cy = gy - CAR_HALF_H;
  const cx = lipX - 30;
  const rotate = i >= 1;
  const angle = rotate ? -0.6 : -0.75;
  const sweep = rotate ? 0.3 : 0;
  // The flattest angle in the sweep must still clear the chasm with room to spare.
  const minAngle = angle + sweep;
  const power = cannonPowerFor(width + 60, minAngle);
  addCannon(b, { x: cx, y: cy, mode: rotate ? 'rotate' : 'auto', angle, sweep, period: 1.8, power });
  gap(b, width, 0);
  if (o.catchRamp) addRail(b, 'upper', lipX + 8, lipX + width, gy + CATCH_RAMP_DEPTH, gy);
  const longest = Math.max(cannonRange(power, angle), cannonRange(power, angle - sweep));
  const path = cannonPath(power, angle);
  const ring = path.filter((_, k) => k % 4 === 2).slice(0, 7);
  for (const [k, p] of ring.entries()) {
    if (k === 3 && o.letter) placeLetter(b, o, { x: cx + p.x, y: cy + p.y });
    else addPickup(b, { kind: 'coin', x: cx + p.x, y: cy + p.y });
  }
  const land = b.x;
  // A golden branch follows: give even the longest throw a run-up to the secret rail.
  flat(b, Math.max(160, cx + longest - land + 90) + (o.golden ? 120 : 0));
  coinRow(b, land + 20, land + 120, 4);
  chunkEnd(b, o, 100, 3);
}

/** Derby shortcuts: an optional cannon hanging over the line flings you far ahead through a coin trail. */
function cannonShortcut(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 140);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 30, 'cannon');
  const gy = b.y;
  const cx = x0 + 110;
  const cy = gy - 56;
  const angle = -0.35;
  const range = 420 + 40 * i;
  const power = cannonPowerFor(range, angle, 56 - CAR_HALF_H);
  addCannon(b, { x: cx, y: cy, mode: 'auto', angle, sweep: 0, period: 1.8, power });
  // The low road: plain hops under the high line.
  hop(b, 56 + 6 * i, 0, 3);
  const m = b.x;
  flat(b, 90);
  coinRow(b, m + 10, m + 70, 3);
  hop(b, 60 + 6 * i, 0, 3);
  flat(b, Math.max(80, cx + range + 40 - b.x));
  const path = cannonPath(power, angle, 56 - CAR_HALF_H);
  const trail = path.filter((_, k) => k % 5 === 3).slice(0, 9);
  for (const [k, p] of trail.entries()) {
    if (k === 4 && o.letter) placeLetter(b, o, { x: cx + p.x, y: cy + p.y });
    else addPickup(b, { kind: 'coin', x: cx + p.x, y: cy + p.y });
  }
  chunkEnd(b, o, 130, 4);
}

/** A dark tunnel: a Flare barrel to light it up, then hops and rolling barrels in the gloom. */
function darkTunnel(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 110);
  const gy = b.y;
  addPickup(b, { kind: 'flare', x: x0 + 40, y: gy - CAR_HALF_H });
  coinRow(b, x0 + 60, x0 + 100, 3);
  maybeBuddy(b, o, x0 + 80);
  const lip = hop(b, 56 + 8 * i, 0, 5);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  const m = b.x;
  flat(b, 170);
  coinRow(b, m + 10, m + 60, 3);
  addBarrel(b, m + 160);
  const hs = b.x;
  hill(b, 140, -20, 8);
  coinRow(b, hs + 10, hs + 130, 5);
  hop(b, 64 + 8 * i, 10, 5);
  if (i >= 1) {
    const f = b.x;
    flat(b, 160);
    addPickup(b, { kind: 'flare', x: f + 30, y: b.y - CAR_HALF_H });
    addBarrel(b, f + 150);
    hop(b, 70, 0, 4);
  }
  chunkEnd(b, o, 130, 4);
}

/** Carnival hammers and pirate ships sweep across the rail: brake or boost to slip past. */
function pendulumAlley(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 90);
  coinRow(b, x0 + 10, x0 + 70, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'pendulum');
  const count = 2 + i;
  for (let k = 0; k < count; k++) {
    const xs = b.x;
    flat(b, 220);
    const gy = b.y;
    const ship = k % 2 === 1;
    const radius = ship ? 16 : 12;
    const length = ship ? 110 : 96;
    b.track.pendulums.push({
      id: nextId(b),
      pivotX: xs + 130,
      pivotY: gy - 14 - length,
      length,
      amp: 0.85 + 0.1 * i,
      period: 2.2 - 0.15 * i,
      phase: k * 1.7,
      radius,
      style: ship ? 'ship' : 'hammer',
    });
    coinRow(b, xs + 20, xs + 80, 3);
    coinRow(b, xs + 170, xs + 210, 2);
  }
  const lip = hop(b, 60 + 6 * i, 0, 5);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  chunkEnd(b, o, 130, 4);
}

/** The villain's strip: grab `+` barrels, hop over `-` barrels. */
function chaseStrip(b: TrackBuilder, o: ChunkOptions, i: number): void {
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
  chunkEnd(b, o, 110, 4);
}

/** A bridge of short trestles that shudder and drop away just after the wheels touch them. */
function crumbleBridge(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 100);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 70, 'crumble');
  const spans = i >= 2 ? 3 : 2;
  let letterSpot = { x: 0, y: 0 };
  for (let s = 0; s < spans; s++) {
    const pieces = 5 + i;
    for (let k = 0; k < pieces; k++) {
      const id = nextId(b);
      const xs = b.x;
      pushSegment(b, { kind: 'flat', len: 48, y0: b.y, y1: b.y, amp: 0, crumbleId: id });
      b.track.crumbles.push({ id, x0: xs, x1: b.x, y: b.y, touchedAt: null, fallen: false });
      if (k % 2 === 0) addPickup(b, { kind: 'coin', x: xs + 24, y: b.y - COIN_LIFT });
    }
    if (s < spans - 1) {
      const lip = hop(b, 54 + 8 * i, 0, 4);
      if (s === 0) letterSpot = arcApex(lip.x, lip.y, b.speed);
    }
  }
  placeLetter(b, o, letterSpot);
  chunkEnd(b, o, 140, 4);
}

/**
 * TNT plungers: ride into a plunger to blow up the boulder wall ahead (missing it costs a hit). From
 * intensity 1 a plunger floats in the air and its wall seals the entrance of a high shortcut with the letter.
 */
function tntRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 300);
  const gy = b.y;
  coinRow(b, x0 + 10, x0 + 50, 3);
  maybeBuddy(b, o, x0 + 30);
  addSign(b, x0 + 20, 'tnt');
  const wallId = addWall(b, 'boulder', x0 + 270, 80);
  addPickup(b, { kind: 'plunger', wallId, x: x0 + 90, y: i >= 2 ? gy - 44 : gy - CAR_HALF_H });
  coinRow(b, x0 + 140, x0 + 240, 4);
  const hs = b.x;
  hill(b, 120, -14, 6);
  coinRow(b, hs + 10, hs + 110, 4);
  if (i >= 1) {
    const xs = b.x;
    flat(b, 460);
    const sy = b.y;
    addSign(b, xs + 10, 'tnt');
    const railX = xs + 160;
    const rail = addRail(b, 'upper', railX, railX + 260, sy - UPPER_CLEARANCE);
    const shortcutWall = addWall(b, 'boulder', railX + 16, 52, rail.y0);
    addPickup(b, { kind: 'plunger', wallId: shortcutWall, x: xs + 60, y: sy - 46 });
    railCoins(b, rail, 6, 50);
    placeLetter(b, o, { x: rail.x1 - 30, y: rail.y0 - CAR_HALF_H - 2 });
    coinRow(b, xs + 100, xs + 140, 2);
  } else {
    const lip = hop(b, 60, 0, 5);
    placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  }
  chunkEnd(b, o, 130, 4);
}

/** A packed downhill line of slow cruisers, spring cruisers and tossers to chain stomps on (and a spiky one). */
function trafficJam(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 70);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 30);
  const climb = b.x;
  hill(b, 160, -60, 0);
  coinRow(b, climb + 10, climb + 150, 5);
  addSign(b, b.x + 10, 'enemy');
  const ds = b.x;
  ramp(b, 420 + 60 * i, 70);
  const kinds: EnemyKind[] = ['cruiser', 'spring_cruiser', 'cruiser', 'tosser', 'cruiser', 'spring_cruiser'];
  const count = 3 + i;
  for (let k = 0; k < count; k++) {
    const kind = i >= 1 && k === count - 1 ? 'spiky' : kinds[k % kinds.length];
    addEnemy(b, kind, ds + 40 + k * 70);
  }
  coinRow(b, ds + 20, ds + 380, 6);
  const lip = hop(b, 56 + 6 * i, 0, 4);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  chunkEnd(b, o, 140, 4);
}

/** A wide snowy valley under a glowing wind column: hold Jump to rise and glide across, release to dive. */
function updraftValley(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 110);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'wind');
  const lipX = b.x;
  const gy = b.y;
  const width = 260 + 60 * i;
  const top = gy - 96 - 6 * i;
  b.track.updrafts.push({ id: nextId(b), x0: lipX + 30, x1: lipX + width - 60, top, bottom: DEATH_Y });
  gap(b, width, 0);
  const n = 6 + i;
  for (let k = 0; k < n; k++) {
    const x = lipX + 60 + ((width - 140) * k) / (n - 1);
    if (k === Math.floor(n / 2) && o.letter) placeLetter(b, o, { x, y: top - 4 });
    else addPickup(b, { kind: 'coin', x, y: top + 2 });
  }
  const land = b.x;
  flat(b, 140);
  coinRow(b, land + 20, land + 120, 4);
  hop(b, 60, 0, 4);
  chunkEnd(b, o, 120, 3);
}

/** Steep icy drops the Rolling Snowball chases you down (lean boost and Nitro Cans keep you ahead). */
function avalancheRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 70);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 30);
  const climb = b.x;
  hill(b, 200, -50, 0);
  coinRow(b, climb + 10, climb + 190, 5);
  flat(b, 20);
  const lip = hop(b, 70 + 10 * i, 60, 6);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  const ds = b.x;
  ramp(b, 200, 30);
  coinRow(b, ds + 10, ds + 190, 5);
  if (i >= 1) addBarrel(b, ds + 190);
  const hs = b.x;
  hill(b, 160, -30, 6);
  coinRow(b, hs + 10, hs + 150, 4);
  hop(b, 60 + 6 * i, 30, 4);
  chunkEnd(b, o, 120, 3);
}

/**
 * A track-switch junction: grab the ↗ arrow (a hop up) to flip the junction onto the fast upper ice rail;
 * a ↘ arrow on the line flips it back down to the slower low road of hops.
 */
function switchJunction(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 300);
  const gy = b.y;
  coinRow(b, x0 + 10, x0 + 40, 2);
  maybeBuddy(b, o, x0 + 20);
  addSign(b, x0 + 30, 'split');
  const jx = x0 + 290;
  const switchId = nextId(b);
  addPickup(b, { kind: 'arrow', dir: 'up', switchId, x: x0 + 90, y: gy - 46 });
  if (i >= 1) addPickup(b, { kind: 'arrow', dir: 'down', switchId, x: x0 + 210, y: gy - CAR_HALF_H });
  coinRow(b, x0 + 120, x0 + 190, 3);
  const climbEnd = jx + 110;
  const rail1 = addRail(b, 'upper', jx, climbEnd, gy, gy - UPPER_CLEARANCE, { lane: 'switch', fast: true });
  const rail2 = addRail(
    b,
    'upper',
    climbEnd,
    climbEnd + 330 + 40 * i,
    gy - UPPER_CLEARANCE,
    gy - UPPER_CLEARANCE,
    {
      lane: 'switch',
      fast: true,
    },
  );
  b.track.switches.push({ id: switchId, x: jx, y: gy, railId: rail1.id, up: false, initialUp: false });
  railCoins(b, rail2, 7, 30);
  placeLetter(b, o, { x: rail2.x1 - 20, y: rail2.y0 - CAR_HALF_H - 2 });
  // The low road: barrels and hops under the fast rail.
  const low = b.x;
  flat(b, 140);
  addBarrel(b, low + 130);
  hop(b, 56 + 6 * i, 0, 3);
  flat(b, Math.max(120, rail2.x1 + 40 - b.x));
  chunkEnd(b, o, 130, 4);
}

/** A gap too wide to jump under an overhead rail: latch on, ride upside-down, drop back down. */
function ceilingFlip(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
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

/** Timed lava geysers on a steady glowing telegraph: hop or brake between cycles. */
function flameRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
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
  placeLetter(b, o, { x: ventXs[1], y: b.y - 84 });
  chunkEnd(b, o, 130, 4);
}

/** Iron platforms bobbing like hydraulic pistons over a magma pit: hop from one to the next. */
function pistonWorks(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 100);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'gap');
  const lipX = b.x;
  const gy = b.y;
  const count = 3 + i;
  const width = 100;
  const spacing = 56 + 4 * i;
  const pitLen = 40 + count * width + (count - 1) * spacing + 40;
  gap(b, pitLen, 0);
  let letterSpot = { x: 0, y: 0 };
  for (let k = 0; k < count; k++) {
    const px = lipX + 40 + k * (width + spacing);
    const y = gy - 8 - (k % 2) * 12;
    const rail = addRail(b, 'upper', px, px + width, y, y, {
      bob: { amp: 12 + 4 * i, period: 2.4, phase: k * 1.3 },
    });
    railCoins(b, rail, 3, 25);
    if (k === 1) letterSpot = arcApex(px + width, y, b.speed);
  }
  placeLetter(b, o, letterSpot);
  chunkEnd(b, o, 140, 4);
}

/** Boost pads into glass barriers too tall to jump: smash through while boosted (or with Nitro / Glitter). */
function glassRun(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const boosted = b.speed * BOOST_PAD_MULT;
  const x0 = b.x;
  flat(b, 70);
  coinRow(b, x0 + 10, x0 + 60, 3);
  maybeBuddy(b, o, x0 + 30);
  addSign(b, x0 + 40, 'glass');
  const count = 1 + Math.min(i, 1);
  for (let k = 0; k < count; k++) {
    flat(b, 70, 'boost');
    const xs = b.x;
    flat(b, 160);
    addWall(b, 'glass', xs + 70, 72);
    coinRow(b, xs + 90, xs + 150, 3);
  }
  hop(b, 110 + 10 * i, 0, 6, boosted);
  const m = b.x;
  flat(b, 90);
  coinRow(b, m + 10, m + 80, 3);
  flat(b, 60, 'boost');
  const lip2 = hop(b, 120, 10, 6, boosted);
  placeLetter(b, o, arcApex(lip2.x, lip2.y, boosted));
  if (i >= 2) {
    flat(b, 60, 'boost');
    const g = b.x;
    flat(b, 140);
    addWall(b, 'glass', g + 60, 72);
  }
  chunkEnd(b, o, 130, 4);
}

/**
 * Beat-flip rails over a pit: a pink lane and a cyan lane one jump apart swap solid/ghost every bar (4 beats).
 * Ride the lower solid lane; when it flashes on beat 4, hop up to the other one (a ghost upper lane just drops
 * you onto the solid lower one).
 */
function beatRails(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 110);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'beat');
  const lipX = b.x;
  const gy = b.y;
  const len = Math.round(b.speed * BEAT_SEC * BEATS_PER_BAR * (1.5 + i));
  gap(b, len, 0);
  const lowColor: BeatColor = i % 2 === 0 ? 'pink' : 'cyan';
  const highColor: BeatColor = lowColor === 'pink' ? 'cyan' : 'pink';
  const low = addRail(b, 'upper', lipX - 30, lipX + len + 30, gy, gy, { beat: lowColor });
  const high = addRail(b, 'upper', lipX + 10, lipX + len - 10, gy - UPPER_CLEARANCE, gy - UPPER_CLEARANCE, {
    beat: highColor,
  });
  railCoins(b, low, 5 + i, 50);
  railCoins(b, high, 5 + i, 40);
  placeLetter(b, o, { x: high.x0 + (high.x1 - high.x0) / 2 + 12, y: high.y0 - CAR_HALF_H - 14 });
  chunkEnd(b, o, 140, 4);
}

/** Kafladidristemarmaris' bombing run: painted reticles become falling crates; stomp cruisers on the way. */
function airRaid(b: TrackBuilder, o: ChunkOptions, i: number): void {
  const x0 = b.x;
  flat(b, 100);
  coinRow(b, x0 + 10, x0 + 80, 4);
  maybeBuddy(b, o, x0 + 40);
  addSign(b, x0 + 60, 'raid');
  const rs = b.x;
  flat(b, 200);
  addEnemy(b, 'cruiser', rs + 120);
  coinRow(b, rs + 10, rs + 80, 3);
  const hs = b.x;
  hill(b, 160, -20, 8);
  coinRow(b, hs + 10, hs + 150, 5);
  const lip = hop(b, 58 + 6 * i, 0, 5);
  placeLetter(b, o, arcApex(lip.x, lip.y, b.speed));
  const fs = b.x;
  flat(b, 220 + 40 * i);
  if (i >= 1) addEnemy(b, i >= 2 ? 'tosser' : 'cruiser', fs + 140);
  coinRow(b, fs + 20, fs + 200, 5);
  const h2 = b.x;
  hill(b, 140, 20, 6);
  coinRow(b, h2 + 10, h2 + 130, 4);
  b.track.raidZones.push({ x0: rs, x1: b.x });
  chunkEnd(b, o, 130, 3);
}

const CHUNK_BUILDERS: Readonly<Record<ChunkKind, (b: TrackBuilder, o: ChunkOptions, i: number) => void>> = {
  warmup_hills: warmupHills,
  gap_hops: gapHops,
  big_drop: bigDrop,
  bounce_chain: bounceChain,
  barrel_gauntlet: barrelGauntlet,
  boost_sprint: boostSprint,
  finale_run: finaleRun,
  cruiser_run: cruiserRun,
  twin_rails: twinRails,
  gate_puzzle: gatePuzzle,
  stomp_chain: stompChain,
  cannon_vault: cannonVault,
  cannon_shortcut: cannonShortcut,
  dark_tunnel: darkTunnel,
  pendulum_alley: pendulumAlley,
  chase_strip: chaseStrip,
  crumble_bridge: crumbleBridge,
  tnt_run: tntRun,
  traffic_jam: trafficJam,
  updraft_valley: updraftValley,
  avalanche_run: avalancheRun,
  switch_junction: switchJunction,
  ceiling_flip: ceilingFlip,
  flame_run: flameRun,
  piston_works: pistonWorks,
  glass_run: glassRun,
  beat_rails: beatRails,
  air_raid: airRaid,
};

/** Every chunk recipe name. */
export const CHUNK_KINDS = Object.keys(CHUNK_BUILDERS) as ChunkKind[];

/**
 * Chunks that carry a park's exclusive mechanic; campaign rides only use them in their own park (Endless mixes
 * everything).
 */
export const EXCLUSIVE_CHUNKS: Readonly<Partial<Record<ChunkKind, GimmickId>>> = {
  gate_puzzle: 'gates',
  cannon_vault: 'cannons',
  cannon_shortcut: 'cannons',
  chase_strip: 'chase',
  tnt_run: 'tnt',
  updraft_valley: 'updrafts',
  ceiling_flip: 'ceiling',
  beat_rails: 'beat_flip',
};

/** Appends one chunk recipe at the builder's cursor. */
export function appendChunk(b: TrackBuilder, spec: ChunkSpec): void {
  const intensity = Math.max(0, Math.min(2, Math.round(spec.intensity ?? 1)));
  if (spec.callout) b.track.callouts.push({ x: calloutX(b, spec.callout), id: spec.callout });
  CHUNK_BUILDERS[spec.kind](b, spec, intensity);
}

// ---------------------------------------------------------------------------------------------------------
// Whole rides
// ---------------------------------------------------------------------------------------------------------

/** Tutorial prompts sit this far before their chunk. */
const CALLOUT_LEAD = 60;

/** The jump prompt moves up to the first gap after the previous prompt (the warm-up hills end in a hop). */
function calloutX(b: TrackBuilder, id: CalloutId): number {
  const prev = b.track.callouts.at(-1)?.x ?? Number.NEGATIVE_INFINITY;
  const gap =
    id === 'jump' ? b.track.segments.find((s) => s.kind === 'gap' && s.x0 > prev + CALLOUT_LEAD) : undefined;
  return Math.min(b.x, gap?.x0 ?? Number.POSITIVE_INFINITY) - CALLOUT_LEAD;
}

/** Track left of the long lift's start, so the car's tail sits on rails. */
const LIFT_TAIL = 56;

/**
 * The lift hill, then the first drop. The long opening lift climbs a gentle run-up from off-screen (left of
 * x = 0) onto the old 80 px lift ramp; the short respawn lift starts at `startX`. Both end at `liftEndX`.
 */
export function appendPrologue(b: TrackBuilder): void {
  const t = b.track;
  t.startX = 16;
  t.liftEndX = t.startX + LIFT_SEC * LIFT_SPEED;
  t.liftStartX = t.liftEndX - LIFT_LONG_SEC * LIFT_LONG_SPEED;
  b.x = Math.floor(t.liftStartX - LIFT_TAIL);
  b.y = 290;
  ramp(b, -b.x, -40);
  ramp(b, 80, -32);
  t.crestX = b.x;
  hill(b, 150, 42);
  flat(b, 90);
}

/** Coin target band for campaign rides: enough slack over the 50-coin stamp without flooding the track. */
export const COIN_MIN = 70;
export const COIN_MAX = 75;

/** Stocked coins on a track (popped coins don't count). */
export function stockedCoins(track: Pick<Track, 'pickups'>): number {
  return track.pickups.filter((p) => p.kind === 'coin' && !p.popped).length;
}

/** Tops up or trims plain ground-row coins so the ride lands inside [`min`, `max`]. */
export function balanceCoins(b: TrackBuilder, min = COIN_MIN, max = COIN_MAX): void {
  let count = stockedCoins(b.track);
  if (count > max) {
    const drop = new Set<number>();
    const rows = [...b.rowCoinIds];
    for (let k = rows.length - 1; k >= 0 && count - drop.size > max; k -= 2) drop.add(rows[k]);
    for (let k = rows.length - 2; k >= 0 && count - drop.size > max; k -= 2) drop.add(rows[k]);
    b.track.pickups = b.track.pickups.filter((p) => !drop.has(p.id));
    count = stockedCoins(b.track);
  }
  if (count > max) {
    // Still over (arcs and set-piece coins): thin the rest evenly along the ride.
    const coins = b.track.pickups.filter((p) => p.kind === 'coin' && !p.popped).sort((p, q) => p.x - q.x);
    const excess = count - max;
    const drop = new Set<number>();
    for (let k = 0; k < excess; k++) drop.add(coins[Math.floor(((k + 0.5) * coins.length) / excess)].id);
    b.track.pickups = b.track.pickups.filter((p) => !drop.has(p.id));
    count = stockedCoins(b.track);
  }
  if (count < min) {
    const t = b.track;
    const busy = (x: number) =>
      t.pickups.some((p) => Math.abs(p.x - x) < 16) ||
      t.gates.some((g) => Math.abs(g.x - x) < 30) ||
      t.vents.some((v) => Math.abs(v.x - x) < 40) ||
      t.walls.some((w) => Math.abs(w.x - x) < 30) ||
      t.pendulums.some((p) => Math.abs(p.pivotX - x) < 60) ||
      t.barrels.some((r) => Math.abs(r.spawnX - x) < 30);
    const start = t.startX + 260;
    const end = t.finishX ?? b.x;
    for (let x = start; x < end && count < min; x += 22) {
      const seg = segmentAt(t.segments, x);
      if ((seg?.kind !== 'flat' && seg?.kind !== 'hill') || seg.crumbleId !== undefined || busy(x)) continue;
      addPickup(b, { kind: 'coin', x, y: segmentY(seg, x) - COIN_LIFT });
      count++;
    }
  }
}

/** A ride's mystery box: the friend inside, or `coins` once that friend is unlocked (a small coin burst). */
export type BoxOption = { friendId: FriendId } | 'coins';

/** The box pad after the photo checkpoint: flat main line, so driving into the box is enough. */
/** A flat pad past the checkpoint; returns where its box (or coin burst) goes. */
function boxPad(b: TrackBuilder): { x: number; gy: number } {
  const x0 = b.x;
  flat(b, 90);
  const x = x0 + 45;
  return { x, gy: groundYAt(b.track, x) ?? b.y };
}

/** The mystery box, or (its friend already joined) a small bonus coin arc on top of the balanced total. */
function placeBox(b: TrackBuilder, box: BoxOption, { x, gy }: { x: number; gy: number }): void {
  if (box === 'coins') {
    for (let k = 0; k < 5; k++)
      addPickup(b, { kind: 'coin', x: x + (k - 2) * 11, y: gy - COIN_LIFT - (2 - Math.abs(k - 2)) * 7 });
  } else addPickup(b, { kind: 'mystery', friendId: box.friendId, x, y: gy - MYSTERY_BOX_HALF });
}

/**
 * Builds a campaign ride: lift hill, chunks with the photo checkpoint halfway, finish arch and run-out. The
 * ride's power barrels go near the start of chunks 1, 3, 5… in order; a mystery `box` sits just past the
 * checkpoint.
 */
export function buildLevelTrack(level: LevelSpec, box?: BoxOption): Track {
  const b = createBuilder(level.gimmick, level.baseSpeed);
  appendPrologue(b);
  const checkpointAt = Math.ceil(level.chunks.length / 2);
  const powers = [...(level.powerUps ?? [])];
  let pad: { x: number; gy: number } | null = null;
  for (const [index, spec] of level.chunks.entries()) {
    if (index === checkpointAt) {
      const cx = b.x;
      flat(b, 100);
      b.track.checkpointX = cx + 50;
      if (box) pad = boxPad(b);
    }
    const start = b.x;
    appendChunk(b, spec);
    if (index % 2 === 1 && powers.length > 0) addPowerBarrel(b, start + 24, powers.shift() as PowerUpId);
  }
  for (const { meters, power } of level.powersAt ?? [])
    addPowerBarrel(b, b.track.startX + meters * PX_PER_METER, power);
  const fx = b.x;
  flat(b, 140);
  b.track.finishX = fx + 70;
  flat(b, 700);
  if (box && box !== 'coins' && pad) placeBox(b, box, pad);
  balanceCoins(b);
  if (box === 'coins' && pad) placeBox(b, box, pad);
  return b.track;
}

/**
 * Endless Coaster chunk pools per park (no race, chase, dark or snowball). Endless is the one mode that mixes
 * every park and mechanic.
 */
export const ENDLESS_PARK_CHUNKS: Readonly<Record<ThemeId, readonly ChunkKind[]>> = {
  boardwalk: ['warmup_hills', 'gap_hops', 'cruiser_run', 'twin_rails', 'gate_puzzle', 'barrel_gauntlet'],
  jungle: ['stomp_chain', 'bounce_chain', 'cannon_vault', 'gap_hops'],
  midway: ['pendulum_alley', 'barrel_gauntlet', 'big_drop', 'cruiser_run'],
  canyon: ['crumble_bridge', 'tnt_run', 'traffic_jam', 'gap_hops'],
  alpine: ['updraft_valley', 'switch_junction', 'avalanche_run', 'big_drop'],
  volcano: ['ceiling_flip', 'flame_run', 'piston_works', 'gap_hops'],
  neon_park: ['boost_sprint', 'glass_run', 'beat_rails', 'air_raid'],
};

/** Endless switches park every this many chunks. */
export const ENDLESS_CHUNKS_PER_PARK = 5;

/** Every chunk Endless can stream. */
export const ENDLESS_CHUNKS: readonly ChunkKind[] = [...new Set(Object.values(ENDLESS_PARK_CHUNKS).flat())];

const ENDLESS_POWERS: readonly PowerUpId[] = ['glitter_mug', 'magnet', 'nitro', 'slow_mo', 'balloon'];

/** A seeded order of the 7 parks for one Endless cycle. */
export function shuffleParks(
  rng: { rngState: number },
  parks: readonly ThemeId[],
  avoidFirst?: ThemeId,
): ThemeId[] {
  const order = shuffle(rng, [...parks]);
  if (avoidFirst && order[0] === avoidFirst && order.length > 1) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

/** Picks the next Endless chunk from the current park's pool; never the same kind twice in a row. */
export function nextEndlessChunk(
  rng: { rngState: number },
  previous: ChunkKind | null,
  meters: number,
  park: ThemeId = 'boardwalk',
): ChunkSpec {
  const pool = ENDLESS_PARK_CHUNKS[park].filter((kind) => kind !== previous);
  const kind = meters < 60 ? 'warmup_hills' : pick(rng, pool);
  const intensity = Math.min(2, Math.floor(meters / 450) + (random(rng) < 0.3 ? 1 : 0));
  return { kind, intensity };
}

/** Endless sprinkles a random power barrel on some chunks. */
export function endlessPower(rng: { rngState: number }): PowerUpId | null {
  return random(rng) < 0.3 ? pick(rng, ENDLESS_POWERS) : null;
}
