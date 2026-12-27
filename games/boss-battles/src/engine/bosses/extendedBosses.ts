/**
 * Bia's circus fight (permanent in both roster modes) and the Extended Roster's Liana and Mateus. Each has
 * a themed arena and three escalating phases, built from the same kit as the classic bosses.
 */
import { ARENA_LEFT, ARENA_RIGHT, FLOOR_Y } from '../constants';
import { randomRange } from '../prng';
import {
  type BossScript,
  burst,
  CENTER,
  type Ctx,
  chestY,
  clampX,
  every,
  floorShot,
  hazard,
  lob,
  type MoveDef,
  RIGHT,
  shockwaves,
  slam,
  speed,
  type Target,
  towardPlayer,
} from './kit';

const floorAt = (x: number): Target => ({ x, y: FLOOR_Y, peak: 50, time: 0.6 });

/** Short floor shockwaves both ways (they fizzle out after `ttl` seconds). */
function shortWaves(c: Ctx, vx: number, ttl: number): void {
  for (const dir of [-1, 1]) {
    hazard(c, {
      kind: 'shockwave',
      behavior: 'shockwave',
      x: c.b.x + dir * (c.b.width / 2 + 4),
      y: c.s.floorY - 6,
      vx: vx * dir * speed(c),
      radius: 6,
      ttl,
    });
  }
}

// --- Bia: The Ringmaster (circus big top) ------------------------------------------------------

export const TRAMPOLINES = [130, 350];
const TRAMPOLINE_Y = 214;

const pinJuggle = (n: number): MoveDef => ({
  id: 'pin_juggle',
  telegraph: 0.55,
  duration: 0.3 * n + 0.3,
  opening: 0.8,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.3, burst(c, n), (i) =>
      lob(c, 'pin', c.b.x, chestY(c.b), clampX(c.p.x + (i % 3 === 1 ? 36 : i % 3 === 2 ? -36 : 0)), 90, {
        radius: 5,
      }),
    );
    return undefined;
  },
});

const trampolineBounce: MoveDef = {
  id: 'trampoline_bounce',
  to: (c) => ({
    x: c.b.x < CENTER ? TRAMPOLINES[1] : TRAMPOLINES[0],
    y: TRAMPOLINE_Y,
    peak: 100,
    time: 0.9,
  }),
  telegraph: 0.2,
  duration: 0.4,
  opening: 0.8,
  start: (c) => {
    lob(c, 'pin', c.b.x, chestY(c.b), clampX(c.p.x), 70, { radius: 5 });
  },
};

const cannonball = (both: boolean): MoveDef => ({
  id: both ? 'cannon_volley' : 'cannonball',
  telegraph: 0.8,
  duration: 0.5,
  opening: 1.0,
  start: (c) => {
    for (const dir of both ? [-1, 1] : [c.b.facing]) floorShot(c, 'cannonball', dir, 95, 10, false);
  },
});

const trapezeSwing: MoveDef = {
  id: 'trapeze_swing',
  to: () => ({ x: CENTER, y: 96, peak: 30, time: 0.6 }),
  telegraph: 0.5,
  duration: 3.2,
  opening: 1.6,
  start: (c) => {
    c.b.memo.air = 1;
  },
  tick: (c, t, dt) => {
    const w = t * 1.6 * speed(c);
    c.b.x = CENTER + Math.sin(w) * 165;
    c.b.y = 96 + Math.abs(Math.sin(w)) * 24;
    c.b.facing = Math.cos(w) >= 0 ? 1 : -1;
    // Balloon bombs float down and pop into tiny shockwaves; a spin pops them safely.
    every(t, dt, 0.3, 0.5, burst(c, 5), () =>
      hazard(c, {
        kind: 'balloon',
        behavior: 'arc',
        x: c.b.x,
        y: c.b.y,
        vx: randomRange(c.s, -30, 30),
        vy: 10,
        gravity: 170 * speed(c),
        radius: 8,
        ttl: 5,
        isSpinBounceable: true,
      }),
    );
    return undefined;
  },
};

const bia: BossScript = {
  arena: 'circus',
  rest: 0.65,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: TRAMPOLINES.map((x) => ({
    kind: 'trampoline',
    x,
    y: TRAMPOLINE_Y,
    w: 50,
    vx: 0,
    minX: x,
    maxX: x,
  })),
  phases: [
    [pinJuggle(2), trampolineBounce],
    [cannonball(false), pinJuggle(3), trampolineBounce],
    [trapezeSwing, cannonball(true), pinJuggle(3)],
  ],
};

// --- Liana: Sugar Queen (candy land) -----------------------------------------------------------

export const WAFFLES = [140, 340];
const WAFFLE_Y = 200;

function gumball(c: Ctx): void {
  const s = speed(c);
  hazard(c, {
    kind: 'gumball',
    behavior: 'ricochet',
    x: c.b.x + c.b.facing * 14,
    y: chestY(c.b),
    vx: 125 * c.b.facing * s,
    vy: -120 * s,
    gravity: 600 * s * s,
    bounceVy: 240 * s,
    bouncesLeft: 7,
    radius: 10,
    ttl: 6,
    isSpinBounceable: true,
  });
}

const gumballBounce = (n: number): MoveDef => ({
  id: 'gumball_bounce',
  telegraph: 0.6,
  duration: 0.45 * n + 0.2,
  opening: 0.9,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.45, burst(c, n), () => gumball(c));
    return undefined;
  },
});

/** A blob of bubblegum that leaves a sticky (slowing) puddle where it lands. */
const gumBlob = (c: Ctx, x: number, targetX: number, y = chestY(c.b)) =>
  lob(c, 'gum_blob', x, y, clampX(targetX), 80, { radius: 6 });

const waffleHop: MoveDef = {
  id: 'waffle_hop',
  to: (c) => ({ x: c.b.x < CENTER ? WAFFLES[1] : WAFFLES[0], y: WAFFLE_Y, peak: 70, time: 0.75 }),
  telegraph: 0.2,
  duration: 0.4,
  opening: 0.8,
  start: (c) => {
    gumBlob(c, c.b.x, c.p.x);
  },
};

const lollipopSlam: MoveDef = {
  id: 'lollipop_slam',
  to: (c) => ({ x: clampX(c.p.x - towardPlayer(c) * 60, 40), y: FLOOR_Y, peak: 80, time: 0.75 }),
  telegraph: 0.25,
  duration: 0.3,
  opening: 1.3,
  start: (c) => {
    c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y });
    shortWaves(c, 200, 0.8);
  },
};

const gumPuddles: MoveDef = {
  id: 'gum_puddles',
  telegraph: 0.6,
  duration: 0.8,
  opening: 0.9,
  tick: (c, t, dt) => {
    every(t, dt, 0, 0.25, burst(c, 2), (i) => gumBlob(c, c.b.x, c.p.x + (i % 2 ? 50 : -20)));
    return undefined;
  },
};

const cottonCloud: MoveDef = {
  id: 'cotton_cloud',
  to: () => ({ x: CENTER, y: 110, peak: 40, time: 0.7 }),
  telegraph: 0.5,
  duration: 2.6,
  opening: 1.5,
  start: (c) => {
    c.b.memo.air = 1;
  },
  tick: (c, t, dt) => {
    const dx = c.p.x - c.b.x;
    c.b.x = clampX(c.b.x + Math.sign(dx) * Math.min(Math.abs(dx), 55 * speed(c) * dt), 40);
    c.b.y = 110 + Math.sin(t * 3) * 6;
    c.b.facing = towardPlayer(c);
    every(t, dt, 0.4, 0.6, burst(c, 3), (i) => (i % 2 ? gumBlob(c, c.b.x, c.b.x, c.b.y) : gumball(c)));
    return undefined;
  },
};

const liana: BossScript = {
  arena: 'candyland',
  rest: 0.65,
  home: { x: RIGHT, y: FLOOR_Y },
  platforms: WAFFLES.map((x) => ({ kind: 'waffle', x, y: WAFFLE_Y, w: 56, vx: 0, minX: x, maxX: x })),
  phases: [
    [gumballBounce(1), waffleHop],
    [lollipopSlam, gumPuddles, gumballBounce(2)],
    [cottonCloud, lollipopSlam, gumballBounce(2)],
  ],
};

// --- Mateus: The Heavyweight (city alley) ------------------------------------------------------

/** The parked car: a standing platform the hero (and Mateus) can jump on. */
export const CAR = { x: 380, y: 206, w: 92 };
const CAR_LEFT = CAR.x - CAR.w / 2;

/** Keeps a floor landing spot clear of the parked car. */
const offCar = (c: Ctx, x: number) => Math.min(clampX(x, 40), CAR_LEFT - c.b.width / 2 - 4);

const bullCharge: MoveDef = {
  id: 'bull_charge',
  // Down off the car first; the charge runs along the floor.
  to: (c) => (c.b.y < FLOOR_Y - 0.5 ? floorAt(offCar(c, c.b.x)) : null),
  telegraph: 1.2,
  duration: 3,
  opening: 2.2,
  start: (c) => {
    const dir = towardPlayer(c);
    const half = c.b.width / 2;
    c.b.memo.dir = dir;
    c.b.memo.stop =
      dir < 0 ? ARENA_LEFT + half + 2 : c.b.x < CAR_LEFT ? CAR_LEFT - half : ARENA_RIGHT - half - 2;
  },
  tick: (c, _t, dt) => {
    const dir = c.b.memo.dir;
    c.b.facing = dir > 0 ? 1 : -1;
    c.b.x += dir * 215 * speed(c) * dt;
    if ((dir > 0 && c.b.x >= c.b.memo.stop) || (dir < 0 && c.b.x <= c.b.memo.stop)) {
      // Bonks the wall (or the car) and stays dazed through the long opening.
      c.b.x = c.b.memo.stop;
      c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y }, { type: 'bonk', x: c.b.x, y: chestY(c.b) });
      return true;
    }
    return undefined;
  },
};

const stomp: MoveDef = {
  id: 'shockwave_stomp',
  to: (c) => ({ x: offCar(c, c.b.x), y: FLOOR_Y, peak: 46, time: 0.6 }),
  telegraph: 0.5,
  duration: 0.3,
  opening: 1.0,
  start: (c) => {
    c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y });
    shockwaves(c, 180);
  },
};

const carHoodSlam: MoveDef = {
  id: 'car_hood_slam',
  to: () => ({ x: CAR.x, y: CAR.y, peak: 90, time: 0.85 }),
  telegraph: 0.3,
  duration: 0.4,
  opening: 1.0,
  start: (c) => {
    const s = speed(c);
    c.s.events.push({ type: 'slam', x: c.b.x, y: c.b.y });
    hazard(c, {
      kind: 'tire',
      behavior: 'bounce',
      x: CAR_LEFT - 4,
      y: CAR.y - 4,
      vx: -150 * s,
      vy: -200 * s,
      gravity: 650 * s * s,
      bounceVy: 230 * s,
      bouncesLeft: 5,
      radius: 9,
      ttl: 6,
      isSpinBounceable: true,
    });
    if (c.b.phase >= 3) floorShot(c, 'spark', -1, 170, 5);
  },
};

const jumpSlam: MoveDef = {
  id: 'jump_slam',
  to: (c) => ({ x: offCar(c, c.p.x), y: FLOOR_Y, peak: 120, time: 1.0 }),
  telegraph: 0.3,
  duration: 1.4,
  opening: 1.3,
  start: (c) => {
    slam(c);
    shockwaves(c, 160);
  },
  tick: (c, t, dt) => {
    every(t, dt, 0.2, 0.22, burst(c, 3), () =>
      hazard(c, {
        kind: 'brick',
        behavior: 'arc',
        x: clampX(c.p.x + randomRange(c.s, -80, 80), 20),
        y: 20,
        vy: 30,
        gravity: 420 * speed(c),
        radius: 7,
        ttl: 5,
        isSpinBounceable: true,
      }),
    );
    return undefined;
  },
};

const mateus: BossScript = {
  arena: 'alley',
  rest: 0.75,
  home: { x: 290, y: FLOOR_Y },
  platforms: [{ kind: 'car', x: CAR.x, y: CAR.y, w: CAR.w, vx: 0, minX: CAR.x, maxX: CAR.x }],
  phases: [
    [bullCharge, stomp],
    [carHoodSlam, bullCharge, stomp],
    [jumpSlam, carHoodSlam, bullCharge],
  ],
};

export const EXTENDED_BOSSES = { bia, liana, mateus };
