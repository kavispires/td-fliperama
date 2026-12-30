/**
 * Draws one frame of a ride on the 480×360 logical canvas: parallax backdrop, trestles and rails in the park's
 * track style, pickups and hazards, rival carts, the chase villain, the player's coaster car with its seated
 * riders, particles, the dark-tunnel headlight and the ride-photo flash. Purely visual: it reads the engine
 * state and events and never changes them.
 */
import {
  BARREL_RADIUS,
  CAMERA_LEAD_X,
  CAR_HALF_H,
  CAR_HALF_W,
  CRUMBLE_DELAY_SEC,
  FLAME_HEIGHT,
  FLAME_WIDTH,
  FLARE_SEC,
  GATE_HEIGHT,
  MYSTERY_BOX_HALF,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../engine/constants';
import { cannonAngle, flamePhase, liftDuration } from '../engine/simulation';
import { THEMES, type ThemeSpec } from '../engine/themes';
import { railSolid, railY, segmentY } from '../engine/trackBuilder';
import type {
  FriendId,
  GameEvent,
  GameState,
  HitCause,
  Parachute,
  Pickup,
  Rail,
  RiderId,
  Segment,
  SignKind,
  VillainId,
} from '../engine/types';
import { drawBackdrop } from './backdrops';
import {
  CAR_CELL,
  CAR_HUBS,
  CAR_SEATS,
  drawCarBackArt,
  drawCarBodyArt,
  drawWheelArt,
  PLAYER_CAR,
  RIVAL_COLORS,
} from './carArt';
import { type CarSheetId, carSheetFor } from './cars';
import {
  alpha,
  type Ctx2D,
  circle,
  dark,
  glow,
  hash,
  hazard,
  light,
  line,
  mix,
  offscreen,
  oval,
  poly,
  rect,
  roundRect,
  star,
  TAU,
  text,
} from './draw';
import {
  drawDizzyStarArt,
  drawParticleArt,
  drawShieldArt,
  type ParticleKind,
  particleAlpha,
  particleSpan,
} from './effectArt';
import { drawEffectCell, hasEffectCell } from './effects';
import { drawEnemy, ENEMY_COLORS } from './enemies';
import { drawHeart, drawObjectArt, drawRoundBarrelArt, LETTER_COLORS, type ObjectCellId } from './objectArt';
import { drawObjectCell } from './objects';
import { drawRider, RIDER_FRAME, type RiderFrame } from './riders';
import {
  drawArrowBarrel,
  drawAuraBack,
  drawAuraFront,
  drawBoss,
  drawCannon,
  drawCrate,
  drawFlareBarrel,
  drawPendulum,
  drawPlunger,
  drawPowerBarrel,
  drawReticle,
  drawSlowMoTint,
  drawSnowball,
  drawSwitch,
  drawUpdraft,
  drawWall,
  POWER_LOOK,
} from './setPieces';

export type RenderOptions = { reducedMotion: boolean; paused: boolean };

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  kind: 'spark' | 'debris' | 'puff' | 'star' | 'text' | 'ring' | 'confetti';
  label?: string;
  spin?: number;
};

export { LETTER_COLORS } from './objectArt';

/** The bailed driver's hop off the front seat, then the co-pilot's slide forward (skipped with reduced motion). */
const EJECT_HOP_SEC = 0.45;
const EJECT_TAU = 0.3;
const EJECT_KICK = 70;
const SEAT_SLIDE_SEC = 0.35;
/** How far above the engine's parachute point the rider hangs once the canopy is open. */
const CHUTE_LIFT = 20;

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** A found friend popping out of a broken mystery box. */
type BoxPop = { friendId: FriendId; x: number; y: number; age: number };
const BOX_POP_SEC = 1.8;

/** Beat-flip rail colours. */
export const BEAT_COLORS = { pink: '#f472b6', cyan: '#22d3ee' } as const;

/** Debris colour per hit cause. */
const HIT_DEBRIS: Record<HitCause, string> = {
  barrel: '#92400e',
  flame: '#f97316',
  gate: '#a16207',
  enemy: '#f97316',
  spiky: '#94a3b8',
  barricade: '#d97706',
  glass: '#a5f3fc',
  boulder: '#78716c',
  pendulum: '#dc2626',
  crate: '#b45309',
  snowball: '#f8fafc',
};
const MAX_PARTICLES = 260;

/** Pickups that glow through the Dark Ride. */
const GLOWING_PICKUPS: ReadonlySet<Pickup['kind']> = new Set([
  'switch',
  'letter',
  'golden',
  'flare',
  'power',
]);

const TIE_COLOR: Record<ThemeSpec['trackStyle'], string> = {
  wood: '#78350f',
  bamboo: '#a16207',
  steel: '#334155',
  iron: '#292524',
  ice: '#bae6fd',
  neon: '#1f2937',
};

/** The misty depth colour under each park's trestles. */
const ABYSS_TINT: Record<ThemeSpec['id'], string> = {
  boardwalk: '#0ea5e9',
  jungle: '#065f46',
  midway: '#2e1065',
  canyon: '#9a3412',
  alpine: '#e2e8f0',
  volcano: '#450a0a',
  neon_park: '#3b0764',
};

/** The labels the renderer paints on the canvas (localized by the UI). */
export type CanvasLabels = { photo: string; finish: string; meters: (m: number) => string };

const DEFAULT_LABELS: CanvasLabels = { photo: 'PHOTO', finish: 'FINISH', meters: (m) => `${m} m` };

export class RolimaRenderer {
  labels: CanvasLabels = DEFAULT_LABELS;
  /** Paint the player's car with the Golden Car skin. */
  golden = false;
  private camX = 0;
  private camY = 0;
  private camReady = false;
  /** Animation clock: only advances while unpaused. */
  private clock = 0;
  private particles: Particle[] = [];
  private boxPops: BoxPop[] = [];
  private flash = 0;
  private flashColor = '#ffffff';
  private shake = 0;
  private gateOpen = new Map<number, number>();
  private dark: [HTMLCanvasElement, Ctx2D] | null = null;
  /** 1 → 0 pulse after the beat-flip warning beat (beat 3) and the swap. */
  private beatPulse = 0;
  /** 0 → 1 ease of the Slow-Mo tint. */
  private slowTint = 0;
  /** Car speed when the driver bailed (drives the hop's forward carry); null = no hop. */
  private ejectSpeed: number | null = null;
  /** Seconds left in the co-pilot's slide to the front seat. */
  private seatSlide = 0;
  private reduced = false;
  readonly res: number;

  constructor(res = 2) {
    this.res = res;
  }

  /** Resets per-ride visual state (camera, particles, gate animations). */
  reset() {
    this.camReady = false;
    this.particles = [];
    this.boxPops = [];
    this.flash = 0;
    this.shake = 0;
    this.beatPulse = 0;
    this.slowTint = 0;
    this.ejectSpeed = null;
    this.seatSlide = 0;
    this.gateOpen.clear();
  }

  // --- Events ----------------------------------------------------------------------------------------------

  onEvents(events: readonly GameEvent[], state: GameState, reducedMotion: boolean) {
    const theme = THEMES[state.theme];
    const car = state.car;
    for (const e of events) {
      switch (e.type) {
        case 'jump':
          this.burst(e.x, e.y + CAR_HALF_H, 6, 'puff', '#e5e7eb', 40);
          break;
        case 'land':
          this.burst(e.x, e.y + CAR_HALF_H, e.hard ? 10 : 4, 'puff', '#e5e7eb', 50);
          if (e.hard) this.burst(e.x, e.y + CAR_HALF_H, 10, 'spark', theme.spark, 140);
          break;
        case 'coin':
          this.burst(e.x, e.y, 5, 'spark', '#fde047', 70);
          break;
        case 'letter':
          this.burst(e.x, e.y, 14, 'star', LETTER_COLORS[e.letter], 110);
          this.popText(e.x, e.y - 10, e.letter, LETTER_COLORS[e.letter]);
          break;
        case 'golden':
          this.burst(e.x, e.y, 24, 'star', '#facc15', 150);
          this.ring(e.x, e.y, '#fde047');
          break;
        case 'coinBonus':
          this.popText(car.x, car.y - 30, e.reward === 'buddy' ? '+1' : '✦', '#fde047');
          break;
        case 'hit':
          this.burst(e.x, e.y, 14, 'debris', HIT_DEBRIS[e.cause], 140);
          if (!reducedMotion) this.shake = 0.25;
          break;
        case 'buddyLost': {
          const chute = state.parachute;
          this.burst(chute?.x ?? e.x, chute?.y ?? e.y, 10, 'puff', '#f8fafc', 60);
          this.ejectSpeed = reducedMotion ? null : car.speed;
          this.seatSlide = reducedMotion ? 0 : SEAT_SLIDE_SEC;
          break;
        }
        case 'buddyBack':
          this.seatSlide = 0;
          this.burst(car.x, car.y - 10, 14, 'star', '#f472b6', 90);
          this.popText(car.x, car.y - 30, '+1', '#f472b6');
          break;
        case 'buddyBarrel':
          this.burst(e.x, e.y, 16, 'debris', '#b45309', 150);
          break;
        case 'shield':
          this.ring(car.x, car.y, '#67e8f9');
          break;
        case 'shieldBreak':
          this.burst(car.x, car.y, 18, 'spark', '#67e8f9', 160);
          break;
        case 'swap':
          this.seatSlide = 0;
          this.burst(car.x, car.y - 16, 8, 'star', '#ffffff', 60);
          break;
        case 'checkpoint':
          this.flash = reducedMotion ? 0.25 : 1;
          this.flashColor = '#ffffff';
          break;
        case 'gateSmash': {
          const gate = state.track.gates.find((g) => g.id === e.gateId);
          if (gate) this.burst(gate.x, gate.y - GATE_HEIGHT / 2, 18, 'debris', '#a16207', 170);
          break;
        }
        case 'boost':
          this.burst(e.x, e.y, 8, 'spark', '#22d3ee', 120);
          break;
        case 'stomp':
          this.burst(e.x, e.y, 8 + Math.min(8, e.combo * 2), 'star', '#fde047', 100 + e.combo * 15);
          if (e.enemy) this.burst(e.x, e.y + 6, 8, 'debris', ENEMY_COLORS[e.enemy], 120);
          if (e.combo > 0)
            this.popText(e.x, e.y - 16, `×${e.combo + 1}`, e.combo >= 3 ? '#f472b6' : '#fde047');
          if (e.high) this.ring(e.x, e.y, '#ffffff');
          break;
        case 'enemySmash':
          this.burst(e.x, e.y, 16, 'star', '#f472b6', 140);
          this.burst(e.x, e.y, 10, 'debris', ENEMY_COLORS[e.kind], 150);
          break;
        case 'enemyWake': {
          const en = state.track.enemies.find((k) => k.id === e.enemyId);
          if (en) this.popText(en.x, en.y - 22, '!', e.kind === 'spiky' ? '#ef4444' : '#fde047');
          break;
        }
        case 'toss':
          this.burst(e.x - 10, e.y - 10, 5, 'puff', '#e5e7eb', 40);
          break;
        case 'powerStart':
          this.ring(car.x, car.y, POWER_LOOK[e.power].color);
          this.burst(car.x, car.y - 6, 18, 'star', POWER_LOOK[e.power].color, 130);
          break;
        case 'powerEnd':
          this.burst(car.x, car.y - 6, 8, 'puff', '#f8fafc', 50);
          break;
        case 'beat':
          if (e.beat === 3 || e.beat === 0) this.beatPulse = 1;
          break;
        case 'cannonEnter':
          this.burst(e.x, e.y, 8, 'puff', '#e5e7eb', 50);
          break;
        case 'cannonFire':
          this.burst(e.x + Math.cos(e.angle) * 18, e.y + Math.sin(e.angle) * 18, 14, 'puff', '#d6d3d1', 90);
          this.burst(e.x + Math.cos(e.angle) * 18, e.y + Math.sin(e.angle) * 18, 12, 'spark', '#fde047', 180);
          if (!reducedMotion) this.shake = 0.18;
          break;
        case 'flare':
          this.burst(e.x, e.y, 20, 'spark', '#fef08a', 160);
          this.flash = reducedMotion ? 0.12 : 0.35;
          this.flashColor = '#fef9c3';
          break;
        case 'tntBlast':
          this.burst(e.x, e.y, 26, 'debris', '#78716c', 220);
          this.burst(e.x, e.y, 18, 'puff', '#a8a29e', 110);
          this.burst(e.x, e.y, 16, 'spark', '#fb923c', 220);
          this.ring(e.x, e.y, '#f97316');
          if (!reducedMotion) this.shake = 0.4;
          this.flash = reducedMotion ? 0.1 : 0.3;
          this.flashColor = '#fed7aa';
          break;
        case 'glassSmash':
          this.burst(e.x, e.y, 22, 'debris', '#a5f3fc', 190);
          this.burst(e.x, e.y, 10, 'spark', '#ffffff', 160);
          break;
        case 'barricadeSmash':
          this.burst(e.x, e.y, 18, 'debris', '#b45309', 170);
          break;
        case 'crumble':
          if (e.phase === 'fall') {
            const c = state.track.crumbles.find((k) => k.id === e.crumbleId);
            for (let x = c ? c.x0 : e.x - 20; x < (c ? c.x1 : e.x + 20); x += 12)
              this.burst(x, (c?.y ?? car.y) + 4, 2, 'debris', theme.trestle, 60);
          } else
            this.burst(
              e.x,
              (state.track.crumbles.find((k) => k.id === e.crumbleId)?.y ?? car.y) + 6,
              6,
              'puff',
              '#d6d3d1',
              30,
            );
          break;
        case 'updraft':
          this.burst(e.x, e.y + 10, 8, 'puff', '#e0f2fe', 60);
          break;
        case 'snowball':
          this.burst(e.x, e.y, e.phase === 'hit' ? 24 : 12, 'puff', '#ffffff', e.phase === 'hit' ? 140 : 70);
          break;
        case 'reticle':
          this.ring(e.x, e.y, '#ef4444');
          break;
        case 'crateDrop':
          this.burst(e.x, e.y, 6, 'puff', '#d6d3d1', 50);
          break;
        case 'crateSmash':
          this.burst(e.x, e.y, 16, 'debris', '#b45309', 160);
          break;
        case 'switchFlip':
          for (const sw of state.track.switches)
            if (sw.id === e.switchId)
              this.burst(sw.x, sw.y - 40, 10, 'spark', e.up ? '#4ade80' : '#fbbf24', 110);
          break;
        case 'dropThrough':
          this.burst(car.x, car.y + CAR_HALF_H, 6, 'spark', theme.spark, 80);
          break;
        case 'parkChange':
          this.flash = reducedMotion ? 0.3 : 0.8;
          this.flashColor = THEMES[e.theme].sky[2];
          break;
        case 'barrelSmash':
          this.burst(e.x, e.y, 14, 'debris', '#92400e', 140);
          break;
        case 'chaseTime':
          this.popText(
            car.x,
            car.y - 34,
            `${e.delta > 0 ? '+' : ''}${e.delta.toFixed(1)}s`,
            e.delta > 0 ? '#4ade80' : '#f87171',
          );
          break;
        case 'ceilingLatch':
        case 'ceilingDrop':
        case 'upperLand':
          this.burst(e.x, e.y, 10, 'spark', theme.spark, 120);
          break;
        case 'fail':
          if (!reducedMotion) this.shake = 0.35;
          this.flash = reducedMotion ? 0.15 : 0.45;
          this.flashColor = '#7f1d1d';
          break;
        case 'respawn':
          this.burst(car.x, car.y, 12, 'puff', '#f8fafc', 60);
          break;
        case 'milestone':
          this.popText(car.x + 40, car.y - 40, this.labels.meters(e.meters), '#fde047');
          break;
        case 'finish':
          for (let i = 0; i < 40; i++) this.confetti(car.x + 20, car.y - 40);
          break;
        case 'boxBreak':
          this.burst(e.x, e.y, 18, 'debris', '#ca8a04', 160);
          this.burst(e.x, e.y, 12, 'star', '#fde047', 120);
          this.ring(e.x, e.y, '#fde047');
          for (let i = 0; i < 24; i++) this.confetti(e.x, e.y - 10);
          this.boxPops.push({ friendId: e.friendId, x: e.x, y: e.y, age: 0 });
          break;
        default:
          break;
      }
    }
  }

  private add(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  private burst(x: number, y: number, n: number, kind: Particle['kind'], color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.4 + Math.random() * 0.6);
      const up = kind === 'puff' ? -0.4 : kind === 'debris' ? -1 : 0;
      this.add({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s + up * speed * 0.6,
        life: 0,
        max: kind === 'puff' ? 0.5 : kind === 'debris' ? 0.9 : 0.55,
        color,
        size: kind === 'puff' ? 3 + Math.random() * 3 : kind === 'debris' ? 2 + Math.random() * 2 : 1.5,
        kind,
        spin: Math.random() * TAU,
      });
    }
  }

  private ring(x: number, y: number, color: string) {
    this.add({ x, y, vx: 0, vy: 0, life: 0, max: 0.45, color, size: 8, kind: 'ring' });
  }

  private popText(x: number, y: number, label: string, color: string) {
    this.add({ x, y, vx: 0, vy: -36, life: 0, max: 0.9, color, size: 11, kind: 'text', label });
  }

  private confetti(x: number, y: number) {
    const colors = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#f472b6'];
    this.add({
      x: x + (Math.random() - 0.5) * 60,
      y,
      vx: (Math.random() - 0.5) * 160,
      vy: -80 - Math.random() * 160,
      life: 0,
      max: 1.6,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 2.5,
      kind: 'confetti',
      spin: Math.random() * TAU,
    });
  }

  // --- Frame -----------------------------------------------------------------------------------------------

  render(ctx: Ctx2D, state: GameState, dt: number, opts: RenderOptions) {
    const step = opts.paused ? 0 : dt;
    this.clock += step;
    this.reduced = opts.reducedMotion;
    this.beatPulse = Math.max(0, this.beatPulse - step * 3);
    this.seatSlide = Math.max(0, this.seatSlide - step);
    const slowTarget = state.power?.id === 'slow_mo' ? 1 : 0;
    this.slowTint += (slowTarget - this.slowTint) * Math.min(1, step * 6);
    const car = state.car;
    const track = state.track;
    const theme = THEMES[state.theme];
    // Camera: the car rides 150 px from the left; vertical drift follows it gently.
    const targetY = Math.max(-34, Math.min(28, (car.y - 205) * 0.45));
    if (!this.camReady) {
      this.camY = targetY;
      this.camReady = true;
    } else this.camY += (targetY - this.camY) * Math.min(1, step * 4);
    // Hold on the lift crest while the car climbs into view, then ease into the usual follow.
    this.camX = track.crestX + softPlus(car.x - track.crestX, 30) - CAMERA_LEAD_X;
    this.flash = Math.max(0, this.flash - step * 2.6);
    this.shake = Math.max(0, this.shake - step);
    this.emitWheelSparks(state, step, theme);
    this.updateParticles(step);

    drawBackdrop(ctx, state.theme, state.level?.billboards === true, this.camX, this.camY, this.clock);

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * 8 * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * 8 * this.shake : 0;
    ctx.save();
    ctx.translate(Math.round((-this.camX + shakeX) * 4) / 4, Math.round((-this.camY + shakeY) * 4) / 4);
    const x0 = this.camX - 60;
    const x1 = this.camX + VIEW_WIDTH + 60;

    this.drawAbyss(ctx, theme);
    for (const u of track.updrafts)
      if (u.x1 > x0 && u.x0 < x1)
        drawUpdraft(ctx, u, this.clock, car.updraftId === u.id, this.camY + VIEW_HEIGHT + 20);
    for (const p of track.pendulums)
      if (p.pivotX + p.length > x0 && p.pivotX - p.length < x1) drawPendulum(ctx, p, state.time);
    this.drawTrestles(ctx, state, theme, x0, x1);
    for (const rail of track.rails)
      if (rail.x1 > x0 && rail.x0 < x1) this.drawAuxRail(ctx, rail, theme, state);
    this.drawDeck(ctx, state, theme, x0, x1);
    this.drawLiftChain(ctx, state, theme);
    for (const sign of track.signs)
      if (sign.x > x0 && sign.x < x1) this.drawSign(ctx, sign.x, sign.y, sign.kind);
    for (const sw of track.switches) if (sw.x > x0 && sw.x < x1) drawSwitch(ctx, sw);
    this.drawArches(ctx, state, x0, x1);
    for (const wall of track.walls) if (wall.x > x0 && wall.x < x1) drawWall(ctx, wall);
    for (const r of state.reticles)
      if (r.x > x0 && r.x < x1) drawReticle(ctx, r, this.clock, opts.reducedMotion);
    for (const gate of state.track.gates) if (gate.x > x0 && gate.x < x1) this.drawGate(ctx, gate, step);
    for (const bumper of state.track.bumpers)
      if (bumper.x > x0 && bumper.x < x1) this.drawBumper(ctx, bumper.x, bumper.y, bumper.width);
    for (const vent of state.track.vents)
      if (vent.x > x0 && vent.x < x1) this.drawVent(ctx, vent, state.time);
    for (const p of state.track.pickups) {
      if (p.x <= x0 || p.x >= x1) continue;
      if (!p.taken) this.drawPickup(ctx, p);
      else if (p.kind === 'mystery') drawObject(ctx, 'mystery_broken', p.x, p.y);
    }
    for (const b of state.track.barrels)
      if (!b.done && b.x > x0 && b.x < x1) this.drawBarrel(ctx, b.x, b.y, b.spin, '#92400e', 'barrel');
    for (const rival of state.rivals) {
      if (rival.x < x0 || rival.x > x1) continue;
      drawCoasterCar(ctx, {
        x: rival.x,
        y: rival.y,
        angle: rival.angle,
        inverted: false,
        front: rival.pair[0],
        back: rival.pair[1],
        frame: rival.stun > 0 ? RIDER_FRAME.scared : RIDER_FRAME.riding,
        body: RIVAL_COLORS[rival.index % RIVAL_COLORS.length],
        golden: false,
        sheet: `rival_${(rival.index % RIVAL_COLORS.length) + 1}` as CarSheetId,
        wheelSpin: rival.x / 4,
        clock: this.clock,
      });
      if (rival.stun > 0) this.drawDizzy(ctx, rival.x, rival.y - 30);
    }
    for (const e of track.enemies)
      if ((!e.defeated || e.tumble) && e.x > x0 && e.x < x1) drawEnemy(ctx, e, this.clock);
    for (const c of state.crates) if (!c.done && c.x > x0 && c.x < x1) drawCrate(ctx, c);
    if (state.chase) this.drawVillain(ctx, state.chase.villain, state.chase.villainX, state.chase.villainY);
    if (state.parachute) this.drawParachute(ctx, state.parachute, opts.reducedMotion);
    this.drawPlayer(ctx, state, opts);
    this.drawBoxPops(ctx, step);
    for (const cannon of track.cannons) {
      if (cannon.x < x0 || cannon.x > x1) continue;
      const loaded = car.surface === 'cannon' && car.cannonId === cannon.id;
      const angle = loaded ? cannonAngle(cannon, car.cannonHeld) : cannon.angle;
      const seg = findSeg(track.segments, cannon.x);
      const groundY = seg && seg.kind !== 'gap' ? segmentY(seg, cannon.x) : null;
      drawCannon(ctx, cannon, angle, loaded, groundY, this.clock, loaded && cannon.mode === 'rotate');
    }
    if (state.snowball) drawSnowball(ctx, state.snowball);
    if (state.boss?.active) drawBoss(ctx, state.boss, this.clock);
    this.drawParticles(ctx);
    ctx.restore();

    if (this.slowTint > 0.01) drawSlowMoTint(ctx, VIEW_WIDTH, VIEW_HEIGHT, this.slowTint);
    if (state.dark) this.drawDarkness(ctx, state);
    if (state.beat && this.beatPulse > 0 && !opts.reducedMotion) {
      // A thin frame flash in the colour about to go solid.
      const next = state.beat.beat === 3 ? (state.beat.solid === 'pink' ? 'cyan' : 'pink') : state.beat.solid;
      ctx.strokeStyle = alpha(BEAT_COLORS[next], 0.55 * this.beatPulse);
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, VIEW_WIDTH - 6, VIEW_HEIGHT - 6);
    }
    if (state.phase === 'lift') {
      const t = Math.min(1, state.phaseTime / liftDuration(state));
      rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#000000', 0.25 * (1 - t)));
    }
    if (this.flash > 0) rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha(this.flashColor, this.flash * 0.85));
  }

  // --- World pieces ----------------------------------------------------------------------------------------

  /** The misty depth under the trestles: sea, dusk fog, snow cloud or city glow. */
  private drawAbyss(ctx: Ctx2D, theme: ThemeSpec) {
    const top = 300;
    const g = ctx.createLinearGradient(0, top, 0, VIEW_HEIGHT + 60);
    const tint = ABYSS_TINT[theme.id];
    g.addColorStop(0, alpha(tint, 0));
    g.addColorStop(0.5, alpha(tint, 0.55));
    g.addColorStop(1, alpha(dark(tint, 0.3), 0.95));
    ctx.fillStyle = g;
    ctx.fillRect(this.camX - 10, top, VIEW_WIDTH + 20, VIEW_HEIGHT + 80);
    if (theme.id === 'volcano') {
      // A molten river glowing under the foundry track.
      const pulse = this.reduced ? 0 : Math.sin(this.clock * 2) * 0.08;
      const lava = ctx.createLinearGradient(0, 330, 0, VIEW_HEIGHT + 60);
      lava.addColorStop(0, alpha('#f97316', 0));
      lava.addColorStop(0.35, alpha('#f97316', 0.55 + pulse));
      lava.addColorStop(1, alpha('#fde047', 0.75));
      ctx.fillStyle = lava;
      ctx.fillRect(this.camX - 10, 330, VIEW_WIDTH + 20, VIEW_HEIGHT + 60);
    }
  }

  private drawTrestles(ctx: Ctx2D, state: GameState, theme: ThemeSpec, x0: number, x1: number) {
    const style = theme.trackStyle;
    const spacing =
      style === 'steel' || style === 'iron' ? 40 : style === 'neon' ? 48 : style === 'bamboo' ? 30 : 32;
    const bottom = this.camY + VIEW_HEIGHT + 20;
    const posts: { x: number; y: number }[] = [];
    const segs = state.track.segments;
    for (let x = Math.floor(x0 / spacing) * spacing; x < x1; x += spacing) {
      const seg = findSeg(segs, x);
      if (!seg || seg.kind === 'gap') {
        posts.push({ x, y: Number.NaN });
        continue;
      }
      posts.push({ x, y: segmentY(seg, x) });
    }
    const beam = theme.trestle;
    const shade = dark(beam, 0.35);
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i];
      if (Number.isNaN(p.y)) continue;
      const q = posts[i + 1];
      const top = p.y + 5;
      switch (style) {
        case 'wood': {
          rect(ctx, p.x - 2, top, 4, bottom - top, beam);
          rect(ctx, p.x + 1, top, 1, bottom - top, shade);
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            for (let k = 0; k < 4; k++) {
              const ya = top + 22 + k * 28;
              const yb = qt + 22 + k * 28;
              if (ya > bottom) break;
              line(ctx, p.x, ya, q.x, yb + 24, alpha(shade, 0.9), 1.4);
              line(ctx, p.x, ya + 24, q.x, yb, alpha(beam, 0.9), 1.4);
              line(ctx, p.x, ya, q.x, yb, beam, 2);
            }
          }
          break;
        }
        case 'steel': {
          rect(ctx, p.x - 3, top, 6, bottom - top, beam);
          rect(ctx, p.x - 3, top, 1.5, bottom - top, light(beam, 0.25));
          rect(ctx, p.x + 1.5, top, 1.5, bottom - top, shade);
          for (let y = top + 10; y < bottom; y += 14) circle(ctx, p.x, y, 0.8, light(beam, 0.4));
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            for (let k = 0; k < 3; k++) {
              const ya = top + 14 + k * 34;
              const yb = qt + 14 + k * 34;
              line(ctx, p.x, ya, q.x, yb + 30, shade, 1.6);
              line(ctx, p.x, ya + 30, q.x, yb, shade, 1.6);
              line(ctx, p.x, ya, q.x, yb, beam, 2.2);
            }
          }
          break;
        }
        case 'bamboo': {
          // Green canes with knuckled nodes, lashed cross-poles.
          for (const off of [-2.5, 2.5]) {
            const cx = p.x + off;
            rect(ctx, cx - 1.6, top, 3.2, bottom - top, beam);
            rect(ctx, cx - 1.6, top, 1, bottom - top, light(beam, 0.3));
            for (let y = top + 9 + (off > 0 ? 7 : 0); y < bottom; y += 16)
              rect(ctx, cx - 2.2, y, 4.4, 1.6, shade);
          }
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            for (let k = 0; k < 4; k++) {
              const ya = top + 18 + k * 30;
              const yb = qt + 18 + k * 30;
              if (ya > bottom) break;
              line(ctx, p.x, ya, q.x, yb, beam, 2.4);
              line(ctx, p.x, ya - 0.8, q.x, yb - 0.8, alpha(light(beam, 0.35), 0.8), 0.8);
              rect(ctx, p.x - 3.5, ya - 2, 7, 3, '#a16207');
              line(ctx, p.x - 3, ya + 1, p.x + 3, ya - 2, '#713f12', 0.8);
            }
            if (i % 3 === 0) {
              // A hanging vine on every third bent.
              const vy = top + 10 + hash(p.x) * 20;
              ctx.strokeStyle = alpha('#15803d', 0.85);
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(p.x, top + 4);
              ctx.quadraticCurveTo(p.x + 10, vy + 20, p.x + 4, vy + 40);
              ctx.stroke();
              circle(ctx, p.x + 7, vy + 22, 2, '#22c55e');
              circle(ctx, p.x + 4, vy + 40, 2.2, '#16a34a');
            }
          }
          break;
        }
        case 'iron': {
          // Heavy riveted box girders with rust streaks and lattice bracing.
          rect(ctx, p.x - 4, top, 8, bottom - top, beam);
          rect(ctx, p.x - 4, top, 2, bottom - top, light(beam, 0.18));
          rect(ctx, p.x + 2, top, 2, bottom - top, shade);
          for (let y = top + 8; y < bottom; y += 12) {
            circle(ctx, p.x - 2.6, y, 0.9, '#1c1917');
            circle(ctx, p.x + 2.6, y, 0.9, '#1c1917');
          }
          const rust = hash(p.x * 1.7);
          if (rust > 0.4) rect(ctx, p.x - 1, top + 6, 1.6, 30 + rust * 40, alpha('#9a3412', 0.55));
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            rect(ctx, p.x, top + 2, q.x - p.x, 4, dark(beam, 0.2));
            for (let k = 0; k < 3; k++) {
              const ya = top + 16 + k * 36;
              const yb = qt + 16 + k * 36;
              line(ctx, p.x, ya, q.x, yb + 32, shade, 2.4);
              line(ctx, p.x, ya + 32, q.x, yb, shade, 2.4);
              line(ctx, p.x, ya, q.x, yb, beam, 3);
            }
          }
          break;
        }
        case 'ice': {
          const g = ctx.createLinearGradient(p.x - 4, 0, p.x + 4, 0);
          g.addColorStop(0, alpha('#e0f2fe', 0.9));
          g.addColorStop(1, alpha(beam, 0.75));
          ctx.fillStyle = g;
          ctx.fillRect(p.x - 3.5, top, 7, bottom - top);
          line(ctx, p.x - 1.5, top, p.x - 1.5, bottom, alpha('#ffffff', 0.7), 0.8);
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            for (let k = 0; k < 3; k++)
              line(ctx, p.x, top + 20 + k * 30, q.x, qt + 20 + k * 30, alpha(beam, 0.7), 2);
          }
          break;
        }
        case 'neon': {
          rect(ctx, p.x - 3, top, 6, bottom - top, '#111827');
          line(ctx, p.x - 3, top, p.x - 3, bottom, alpha(beam, 0.85), 1);
          line(ctx, p.x + 3, top, p.x + 3, bottom, alpha(theme.rail, 0.6), 1);
          if (q && !Number.isNaN(q.y)) {
            const qt = q.y + 5;
            for (let k = 0; k < 3; k++) {
              const ya = top + 18 + k * 34;
              const yb = qt + 18 + k * 34;
              line(ctx, p.x, ya, q.x, yb, '#1f2937', 3);
              line(ctx, p.x, ya, q.x, yb, alpha(k % 2 ? theme.rail : beam, 0.65), 1);
            }
          }
          break;
        }
      }
    }
  }

  private drawDeck(ctx: Ctx2D, state: GameState, theme: ThemeSpec, x0: number, x1: number) {
    const style = theme.trackStyle;
    for (const seg of state.track.segments) {
      if (seg.kind === 'gap' || seg.x1 < x0 || seg.x0 > x1) continue;
      if (seg.crumbleId !== undefined) {
        this.drawCrumble(ctx, state, seg, theme);
        continue;
      }
      const a = Math.max(seg.x0, x0);
      const b = Math.min(seg.x1, x1);
      const pts: number[] = [];
      for (let x = a; x < b; x += 5) pts.push(x, segmentY(seg, x));
      pts.push(b, segmentY(seg, b));
      // Ties.
      const tie = TIE_COLOR[style];
      for (let x = Math.ceil(a / 9) * 9; x <= b; x += 9) {
        const y = segmentY(seg, x);
        rect(ctx, x - 1.5, y + 1, 3, 6, tie);
      }
      // Rails.
      if (style === 'neon') {
        stroke(ctx, pts, 0, alpha(theme.rail, 0.25), 7);
        stroke(ctx, pts, 0, theme.rail, 2.2);
        stroke(ctx, pts, 5, alpha(theme.trestle, 0.3), 5);
        stroke(ctx, pts, 5, theme.trestle, 1.4);
      } else {
        stroke(ctx, pts, 5, theme.railShade, 2.4);
        stroke(ctx, pts, 0, theme.railShade, 3.6);
        stroke(ctx, pts, -0.6, theme.rail, 2.2);
        if (style === 'ice') stroke(ctx, pts, -1.2, alpha('#ffffff', 0.85), 0.8);
        if (style === 'steel') stroke(ctx, pts, -1, alpha('#ffffff', 0.35), 0.6);
        if (style === 'iron') stroke(ctx, pts, -1, alpha('#fdba74', 0.35), 0.6);
        if (style === 'bamboo')
          for (let x = Math.ceil(a / 22) * 22; x <= b; x += 22) {
            const y = segmentY(seg, x);
            rect(ctx, x - 0.8, y - 2, 1.6, 4, dark(theme.rail, 0.35));
          }
      }
      if (style === 'ice')
        for (let x = Math.ceil(a / 13) * 13; x <= b; x += 13) {
          const y = segmentY(seg, x) + 7;
          const len = 4 + hash(x) * 9;
          poly(ctx, [x - 2, y, x + 2, y, x, y + len], alpha('#e0f2fe', 0.85));
        }
      if (seg.kind === 'boost') this.drawBoostStrip(ctx, seg, a, b);
      // Buffer caps at gap lips.
      for (const end of [seg.x0, seg.x1]) {
        if (end < a - 1 || end > b + 1) continue;
        const neighbour = findSeg(state.track.segments, end === seg.x0 ? end - 1 : end + 1);
        if (neighbour && neighbour.kind !== 'gap') continue;
        const y = segmentY(seg, end);
        rect(ctx, end - 2, y - 3, 4, 10, '#facc15');
        hazard(ctx, end - 2, y - 3, 4, 10, '#facc15', '#111827');
      }
    }
  }

  /** A breakaway plank: shakes once touched, cracks, then falls (the segment becomes a gap). */
  private drawCrumble(ctx: Ctx2D, state: GameState, seg: Segment, theme: ThemeSpec) {
    const c = state.track.crumbles.find((k) => k.id === seg.crumbleId);
    const touched = c?.touchedAt != null ? state.time - c.touchedAt : -1;
    const warn = touched >= 0 ? Math.min(1, touched / CRUMBLE_DELAY_SEC) : 0;
    const jitter = touched >= 0 && !this.reduced ? Math.sin(this.clock * 60) * 1.4 * warn : 0;
    const sag = warn * 2;
    const a = seg.x0 + 1;
    const b = seg.x1 - 1;
    const y = segmentY(seg, a) + sag;
    const plank = touched >= 0 ? mix(theme.trestle, '#ef4444', warn * 0.6) : theme.trestle;
    ctx.save();
    ctx.translate(jitter, 0);
    rect(ctx, a, y - 1, b - a, 7, dark(plank, 0.15));
    rect(ctx, a, y - 1, b - a, 2, light(plank, 0.25));
    for (let x = a + 6; x < b; x += 12) rect(ctx, x - 0.5, y, 1, 6, dark(plank, 0.45));
    // Cracks.
    ctx.strokeStyle = alpha('#1c1917', 0.55 + warn * 0.4);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const cx = a + (b - a) * (0.2 + k * 0.3);
      ctx.moveTo(cx, y - 1);
      ctx.lineTo(cx + 3, y + 2);
      ctx.lineTo(cx - 1, y + 4);
      ctx.lineTo(cx + 2, y + 6);
    }
    ctx.stroke();
    line(ctx, a, y - 1, b, y - 1, theme.rail, 2);
    // Corner bolts popping.
    circle(ctx, a + 2, y + 2.5, 1, '#facc15');
    circle(ctx, b - 2, y + 2.5, 1, '#facc15');
    ctx.restore();
  }

  private drawBoostStrip(ctx: Ctx2D, seg: Segment, a: number, b: number) {
    const phase = (this.clock * 60) % 16;
    for (let x = Math.ceil((a - phase) / 16) * 16 + phase; x < b - 4; x += 16) {
      const y = segmentY(seg, x) - 3;
      glow(ctx, x, y, 8, '#22d3ee', 0.35);
      poly(ctx, [x - 4, y - 3, x, y - 3, x + 4, y, x, y + 3, x - 4, y + 3, x, y], '#67e8f9');
    }
  }

  private drawLiftChain(ctx: Ctx2D, state: GameState, theme: ThemeSpec) {
    const start = state.track.liftStartX - CAR_HALF_W;
    const crest = state.track.crestX;
    const seg = findSeg(state.track.segments, start + 1);
    if (!seg || crest < this.camX - 20) return;
    const move = state.phase === 'lift' ? (this.clock * 40) % 6 : 0;
    for (let x = start + move; x < crest; x += 6) {
      const s = findSeg(state.track.segments, x);
      if (!s) continue;
      const y = segmentY(s, x);
      rect(ctx, x - 1.5, y - 1.5, 3, 2, '#1f2937');
    }
    const s0 = findSeg(state.track.segments, crest - 0.5);
    if (s0) {
      const y = segmentY(s0, crest - 0.5);
      circle(ctx, crest, y + 2, 4, dark(theme.railShade, 0.2), '#111827');
    }
  }

  private drawAuxRail(ctx: Ctx2D, rail: Rail, theme: ThemeSpec, state: GameState) {
    const a = Math.max(rail.x0, this.camX - 60);
    const b = Math.min(rail.x1, this.camX + VIEW_WIDTH + 60);
    const t = state.time;
    const ry = (x: number) => railY(rail, x, t);
    const style = theme.trackStyle;
    const color = rail.beat
      ? BEAT_COLORS[rail.beat]
      : rail.lane === 'switch'
        ? '#a5f3fc'
        : rail.lane === 'secret'
          ? '#fde68a'
          : theme.auxRail;
    if (rail.kind === 'ceiling') {
      // Hangers to the sky, an I-beam, and the running rail the car latches under.
      for (let x = Math.ceil(a / 40) * 40; x <= b; x += 40) {
        const y = ry(x);
        line(ctx, x, y - 6, x, this.camY - 20, alpha(dark(color, 0.3), 0.9), 1.5);
      }
      const y0 = ry(a);
      const y1 = ry(b);
      poly(ctx, [a, y0 - 7, b, y1 - 7, b, y1 - 2, a, y0 - 2], dark(color, 0.35));
      line(ctx, a, y0 - 7, b, y1 - 7, light(color, 0.2), 1);
      line(
        ctx,
        a,
        y0,
        b,
        y1,
        style === 'neon' ? alpha(color, 0.35) : theme.railShade,
        style === 'neon' ? 6 : 3.2,
      );
      line(ctx, a, y0, b, y1, color, 2);
      for (let x = Math.ceil(a / 10) * 10; x <= b; x += 10) {
        const y = ry(x);
        rect(ctx, x - 1, y - 5, 2, 4, dark(color, 0.45));
      }
      return;
    }
    if (rail.beat) {
      this.drawBeatRail(ctx, rail, state, a, b, color);
      return;
    }
    const secret = rail.lane === 'secret';
    if (secret) ctx.globalAlpha = 0.55 + (this.reduced ? 0 : Math.sin(this.clock * 3 + rail.id) * 0.2);
    if (rail.bob) {
      // Piston housings: a cylinder from the ground with a chrome rod that slides with the rail.
      for (const x of [a + 14, b - 14]) {
        if (x < rail.x0 || x > rail.x1) continue;
        const y = ry(x);
        const g = findSeg(state.track.segments, x);
        const to = g && g.kind !== 'gap' ? segmentY(g, x) : this.camY + VIEW_HEIGHT + 20;
        const housingTop = Math.min(to, railY(rail, x, 0) + rail.bob.amp + 14);
        rect(ctx, x - 2, y + 4, 4, housingTop - y - 4, '#e5e7eb');
        rect(ctx, x - 2, y + 4, 1.2, housingTop - y - 4, '#ffffff');
        rect(ctx, x - 5, housingTop, 10, to - housingTop, '#475569');
        rect(ctx, x - 5, housingTop, 10, 3, '#94a3b8');
        hazard(ctx, x - 5, to - 6, 10, 6, '#facc15', '#111827');
      }
    } else {
      for (let x = Math.ceil(a / 44) * 44; x <= b; x += 44) {
        const y = ry(x);
        const g = findSeg(state.track.segments, x);
        const to = g && g.kind !== 'gap' ? segmentY(g, x) : this.camY + VIEW_HEIGHT + 20;
        rect(ctx, x - 1.5, y + 4, 3, to - y - 4, alpha(dark(theme.trestle, 0.1), 0.95));
      }
    }
    const y0 = ry(a);
    const y1 = ry(b);
    for (let x = Math.ceil(a / 9) * 9; x <= b; x += 9) rect(ctx, x - 1.5, ry(x) + 1, 3, 5, dark(color, 0.45));
    line(ctx, a, y0 + 5, b, y1 + 5, dark(color, 0.3), 2);
    if (style === 'neon' || rail.lane === 'switch') line(ctx, a, y0, b, y1, alpha(color, 0.3), 6);
    line(ctx, a, y0, b, y1, dark(color, 0.2), 3.4);
    line(ctx, a, y0 - 0.6, b, y1 - 0.6, color, 2);
    if (rail.lane === 'switch' || rail.fast) {
      // Icy express lane: chevrons racing forward plus a white glint.
      line(ctx, a, y0 - 1.2, b, y1 - 1.2, alpha('#ffffff', 0.85), 0.8);
      const phase = (this.clock * 80) % 18;
      for (let x = Math.ceil((a - phase) / 18) * 18 + phase; x < b - 4; x += 18) {
        const y = ry(x) - 5;
        poly(
          ctx,
          [x - 3, y - 2.5, x, y - 2.5, x + 3, y, x, y + 2.5, x - 3, y + 2.5, x, y],
          alpha('#e0f2fe', 0.85),
        );
      }
    } else if (rail.lane === 'twin') {
      // Twin Rails top lane: rider-red trim stripes so the two lanes read apart.
      for (let x = Math.ceil(a / 30) * 30; x <= b; x += 30) rect(ctx, x - 4, ry(x) + 2, 8, 2, '#f43f5e');
    } else if (secret) {
      for (let x = Math.ceil(a / 26) * 26; x <= b; x += 26) {
        const tw = this.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(this.clock * 5 + x);
        star(ctx, x, ry(x) - 6, 1.6 + tw, alpha('#fef08a', tw));
      }
    }
    ctx.globalAlpha = 1;
  }

  /** A beat-flip rail: solid in its colour, a dotted ghost when the other colour has the beat. */
  private drawBeatRail(ctx: Ctx2D, rail: Rail, state: GameState, a: number, b: number, color: string) {
    const solid = railSolid(rail, state.time);
    const beat = state.beat?.beat ?? 0;
    const y0 = railY(rail, a, state.time);
    const y1 = railY(rail, b, state.time);
    // About to flip (beat 3): solid rails blink, ghost rails start to fill in.
    const warn = beat === 3 && !this.reduced ? 0.5 + 0.5 * Math.sin(this.clock * 30) : 0;
    if (solid) {
      glow(ctx, (a + b) / 2, (y0 + y1) / 2, Math.max(24, (b - a) / 2), color, 0.22 + this.beatPulse * 0.25);
      line(ctx, a, y0 + 6, b, y1 + 6, dark(color, 0.45), 2.4);
      for (let x = Math.ceil(a / 9) * 9; x <= b; x += 9)
        rect(ctx, x - 2, railY(rail, x, state.time) + 1, 4, 6, dark(color, 0.35));
      line(ctx, a, y0, b, y1, alpha(color, 0.4), 10);
      line(ctx, a, y0, b, y1, dark(color, 0.2), 4.4);
      line(ctx, a, y0 - 0.6, b, y1 - 0.6, warn ? mix(color, '#ffffff', warn) : color, 3);
      line(ctx, a, y0 - 1.6, b, y1 - 1.6, alpha('#ffffff', 0.75), 0.9);
    } else {
      // Ghost: a dotted outline of the rail and its ties, filling in as the swap nears.
      ctx.setLineDash([5, 5]);
      line(ctx, a, y0, b, y1, alpha(color, 0.55 + warn * 0.4), 2.2);
      line(ctx, a, y0 + 6, b, y1 + 6, alpha(color, 0.3 + warn * 0.3), 1.2);
      ctx.setLineDash([]);
      for (let x = Math.ceil(a / 18) * 18; x <= b; x += 18)
        rect(ctx, x - 1, railY(rail, x, state.time) + 1, 2, 5, alpha(color, 0.3));
    }
    // End caps with a musical note so the colour pairing is readable at a glance.
    for (const [x, y] of [
      [a, y0],
      [b, y1],
    ] as const) {
      if (x !== rail.x0 && x !== rail.x1) continue;
      circle(ctx, x, y + 2, 3, solid ? color : alpha(color, 0.35), solid ? '#111827' : undefined);
    }
  }

  private drawSign(ctx: Ctx2D, x: number, y: number, kind: SignKind) {
    rect(ctx, x - 1, y - 24, 2, 24, '#475569');
    const cy = y - 30;
    poly(ctx, [x, cy - 9, x + 9, cy, x, cy + 9, x - 9, cy], '#facc15', '#111827');
    const k = '#111827';
    switch (kind) {
      case 'gap':
        rect(ctx, x - 5, cy, 3, 2, k);
        rect(ctx, x + 2, cy, 3, 2, k);
        poly(ctx, [x - 2, cy + 2, x + 2, cy + 2, x, cy + 5], k);
        break;
      case 'ceiling':
        rect(ctx, x - 5, cy - 5, 10, 1.6, k);
        poly(ctx, [x, cy - 3, x + 3, cy + 1, x - 3, cy + 1], k);
        rect(ctx, x - 1, cy, 2, 4, k);
        break;
      case 'gate':
        for (let i = -1; i <= 1; i++) rect(ctx, x + i * 3 - 0.8, cy - 4, 1.6, 8, k);
        rect(ctx, x - 4, cy - 1, 8, 1.4, k);
        break;
      case 'flame':
        poly(ctx, [x, cy - 5, x + 3.5, cy + 3, x, cy + 5, x - 3.5, cy + 3], '#ef4444');
        break;
      case 'split':
        line(ctx, x, cy + 5, x, cy, k, 1.6);
        line(ctx, x, cy, x - 4, cy - 4, k, 1.6);
        line(ctx, x, cy, x + 4, cy - 4, k, 1.6);
        break;
      case 'boost':
        text(ctx, '»', x, cy, k, 11);
        break;
      case 'barrel':
        circle(ctx, x, cy, 3.6, '#92400e', k);
        break;
      case 'blocker':
        rect(ctx, x - 5, cy - 3, 10, 6, k);
        rect(ctx, x - 3, cy - 1, 2, 2, '#facc15');
        rect(ctx, x + 1, cy - 1, 2, 2, '#facc15');
        break;
      case 'cannon':
        ctx.save();
        ctx.translate(x, cy + 1);
        ctx.rotate(-0.6);
        rect(ctx, -2, -2.5, 8, 5, k);
        ctx.restore();
        circle(ctx, x - 1, cy + 2, 2.4, k);
        break;
      case 'pendulum':
        line(ctx, x, cy - 5, x + 3, cy + 2, k, 1.2);
        circle(ctx, x + 3, cy + 2.5, 2.6, k);
        ctx.beginPath();
        ctx.arc(x, cy - 5, 8, Math.PI * 0.25, Math.PI * 0.75);
        ctx.strokeStyle = k;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        break;
      case 'crumble':
        rect(ctx, x - 5, cy - 3, 4, 3, k);
        rect(ctx, x + 1, cy - 3, 4, 3, k);
        rect(ctx, x - 3, cy + 2, 2, 2, k);
        rect(ctx, x + 2, cy + 3, 2, 2, k);
        break;
      case 'tnt':
        rect(ctx, x - 4.5, cy - 4, 9, 8, '#dc2626');
        text(ctx, 'TNT', x, cy + 0.5, '#ffffff', 4.5, 'center', '900');
        break;
      case 'wind':
        for (let i = -1; i <= 1; i++) {
          line(ctx, x + i * 3, cy + 5, x + i * 3, cy - 3, k, 1.2);
          poly(ctx, [x + i * 3 - 1.8, cy - 2, x + i * 3 + 1.8, cy - 2, x + i * 3, cy - 5], k);
        }
        break;
      case 'glass':
        rect(ctx, x - 4, cy - 5, 8, 10, '#a5f3fc');
        line(ctx, x - 2, cy - 5, x + 1, cy, k, 0.8);
        line(ctx, x + 1, cy, x - 1, cy + 5, k, 0.8);
        line(ctx, x + 1, cy, x + 4, cy + 2, k, 0.8);
        break;
      case 'beat':
        circle(ctx, x - 2, cy + 3, 2, '#f472b6');
        rect(ctx, x - 0.6, cy - 5, 1.2, 8, k);
        circle(ctx, x + 3, cy + 1, 2, '#22d3ee');
        rect(ctx, x + 4.4, cy - 6, 1.2, 7, k);
        line(ctx, x, cy - 5, x + 5, cy - 6, k, 1.4);
        break;
      case 'raid':
        circle(ctx, x, cy, 4.5, 'rgba(0,0,0,0)', '#dc2626', 1.4);
        line(ctx, x - 6, cy, x + 6, cy, '#dc2626', 1.2);
        line(ctx, x, cy - 6, x, cy + 6, '#dc2626', 1.2);
        break;
      case 'enemy':
        ctx.beginPath();
        ctx.arc(x, cy + 3, 5, Math.PI, 0);
        ctx.fillStyle = k;
        ctx.fill();
        rect(ctx, x - 2.5, cy - 0.5, 1.6, 1.6, '#facc15');
        rect(ctx, x + 1, cy - 0.5, 1.6, 1.6, '#facc15');
        poly(ctx, [x - 2, cy - 6, x + 2, cy - 6, x, cy - 3.5], k);
        break;
    }
  }

  private drawArches(ctx: Ctx2D, state: GameState, x0: number, x1: number) {
    const { checkpointX, finishX } = state.track;
    if (checkpointX !== null && checkpointX > x0 - 40 && checkpointX < x1 + 40) {
      const seg = findSeg(state.track.segments, checkpointX);
      const y = seg ? segmentY(seg, checkpointX) : 250;
      const passed = state.checkpoint !== null;
      this.drawArch(ctx, checkpointX, y, passed ? '#22c55e' : '#38bdf8', this.labels.photo, 'photo');
    }
    if (finishX !== null && finishX > x0 - 40 && finishX < x1 + 40) {
      const seg = findSeg(state.track.segments, finishX);
      const y = seg ? segmentY(seg, finishX) : 250;
      this.drawArch(ctx, finishX, y, '#facc15', this.labels.finish, 'finish');
    }
  }

  private drawArch(ctx: Ctx2D, x: number, y: number, color: string, label: string, kind: 'photo' | 'finish') {
    const top = y - 104;
    const w = 34;
    for (const side of [-1, 1]) {
      rect(ctx, x + side * w - 3, top, 6, y - top + 4, dark(color, 0.35));
      rect(ctx, x + side * w - 3, top, 2, y - top + 4, light(color, 0.3));
      for (let k = top + 8; k < y; k += 12)
        circle(ctx, x + side * w, k, 1.4, k % 24 < 12 ? '#fef9c3' : color);
    }
    if (kind === 'finish') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - w - 4, top - 6, w * 2 + 8, 18);
      ctx.clip();
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 4; j++)
          rect(ctx, x - w - 4 + i * 4.4, top - 6 + j * 4.5, 4.4, 4.5, (i + j) % 2 ? '#111827' : '#f8fafc');
      ctx.restore();
      roundRect(ctx, x - 24, top - 22, 48, 14, 4, '#111827', color);
      text(ctx, label, x, top - 15, color, 9, 'center', '900');
    } else {
      roundRect(ctx, x - w - 4, top - 8, w * 2 + 8, 18, 5, '#0f172a', color);
      // Camera icon.
      roundRect(ctx, x - w + 2, top - 4, 14, 10, 2, '#e2e8f0');
      circle(ctx, x - w + 9, top + 1, 3, '#0f172a');
      circle(ctx, x - w + 9, top + 1, 1.4, '#38bdf8');
      text(ctx, label, x + 6, top + 1, color, 9, 'center', '900');
    }
  }

  private drawGate(ctx: Ctx2D, gate: GameState['track']['gates'][number], step: number) {
    const target = gate.open || gate.smashed ? 1 : 0;
    const prev = this.gateOpen.get(gate.id) ?? target;
    const open = prev + (target - prev) * Math.min(1, step * 8);
    this.gateOpen.set(gate.id, open);
    const top = gate.y - GATE_HEIGHT;
    // Frame posts.
    for (const side of [-1, 1]) {
      rect(ctx, gate.x + side * 9 - 2, top - 6, 4, GATE_HEIGHT + 6, '#334155');
      circle(ctx, gate.x + side * 9, top - 7, 3, gate.open ? '#22c55e' : '#ef4444');
    }
    rect(ctx, gate.x - 11, top - 8, 22, 3, '#475569');
    if (gate.smashed) {
      // Splintered stubs.
      for (let i = 0; i < 3; i++)
        poly(
          ctx,
          [gate.x - 6 + i * 5, gate.y, gate.x - 4 + i * 5, gate.y - 10 - i * 3, gate.x - 2 + i * 5, gate.y],
          '#a16207',
        );
      return;
    }
    const h = GATE_HEIGHT * (1 - open * 0.92);
    // Portcullis bars raised by `open`.
    const y0 = top;
    hazard(ctx, gate.x - 7, y0 + h - 8, 14, 8, '#facc15', '#111827');
    for (let i = 0; i < 4; i++) rect(ctx, gate.x - 6 + i * 4, y0, 1.6, h - 6, '#a16207');
    for (let k = y0 + 10; k < y0 + h - 8; k += 14) rect(ctx, gate.x - 7, k, 14, 1.6, '#78350f');
  }

  private drawBumper(ctx: Ctx2D, x: number, y: number, width: number) {
    const top = y - 5;
    for (let i = -1; i <= 1; i += 2) {
      for (let k = 0; k < 4; k++)
        line(
          ctx,
          x + i * width * 0.3 - 3,
          top + 8 + k * 3,
          x + i * width * 0.3 + 3,
          top + 9.5 + k * 3,
          '#94a3b8',
          1.2,
        );
    }
    roundRect(ctx, x - width / 2, top, width, 7, 3, '#ef4444');
    for (let i = 0; i < 6; i++)
      rect(ctx, x - width / 2 + 3 + i * ((width - 6) / 6), top + 1, (width - 6) / 12, 5, '#fef2f2');
    rect(ctx, x - width / 2 + 2, top + 18, width - 4, 2.5, '#475569');
  }

  private drawVent(ctx: Ctx2D, vent: GameState['track']['vents'][number], time: number) {
    const { phase, remaining } = flamePhase(vent, time);
    const x = vent.x;
    const y = vent.y;
    rect(ctx, x - FLAME_WIDTH / 2 - 2, y - 3, FLAME_WIDTH + 4, 4, '#1f2937');
    for (let i = 0; i < 5; i++) rect(ctx, x - FLAME_WIDTH / 2 + i * 4 + 1, y - 2.5, 2, 3, '#f97316');
    if (phase === 'telegraph') {
      const blink = Math.floor(this.clock * 12) % 2 === 0;
      glow(ctx, x, y - 4, 16, '#f97316', blink ? 0.7 : 0.4);
      for (let i = 0; i < 4; i++) {
        const t = (this.clock * 1.4 + i * 0.25) % 1;
        circle(ctx, x - 6 + i * 4, y - 4 - t * 16, 2 + t * 3, alpha('#57534e', 0.6 * (1 - t)));
      }
      poly(ctx, [x - 4, y - 2, x, y - 10 - (1 - remaining) * 4, x + 4, y - 2], '#fde047');
    } else if (phase === 'erupt') {
      const h = FLAME_HEIGHT;
      const flick = Math.sin(this.clock * 40) * 3;
      glow(ctx, x, y - h / 2, 34, '#f97316', 0.55);
      poly(
        ctx,
        [
          x - FLAME_WIDTH / 2,
          y,
          x - 4,
          y - h * 0.7,
          x - 1 + flick,
          y - h - 4,
          x + 5,
          y - h * 0.6,
          x + FLAME_WIDTH / 2,
          y,
        ],
        '#ef4444',
      );
      poly(
        ctx,
        [x - 7, y, x - 2, y - h * 0.6, x + flick * 0.5, y - h * 0.85, x + 4, y - h * 0.45, x + 7, y],
        '#f97316',
      );
      poly(ctx, [x - 4, y, x, y - h * 0.5 + flick, x + 4, y], '#fde047');
    }
  }

  private drawPickup(ctx: Ctx2D, p: Pickup) {
    const bob = Math.sin(this.clock * 3 + p.x * 0.05) * 1.5;
    const y = p.y + bob;
    switch (p.kind) {
      case 'coin': {
        if (p.pull !== undefined) this.drawCoinTrail(ctx, p);
        const w = Math.abs(Math.cos(this.clock * 4 + p.x * 0.03));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(Math.max(0.2, w), 1);
        if (!drawObjectCell(ctx, 'coin')) {
          oval(ctx, 0, 0, 4.6, 4.6, '#b45309');
          oval(ctx, 0, 0, 3.8, 3.8, '#facc15');
          if (w > 0.4) rect(ctx, -0.6, -2.4, 1.2, 4.8, '#fef08a');
        }
        ctx.restore();
        break;
      }
      case 'letter':
        glow(ctx, p.x, y, 16, LETTER_COLORS[p.letter], 0.45);
        drawObject(ctx, `letter_${p.letter}`, p.x, y);
        break;
      case 'golden': {
        glow(ctx, p.x, y, 22, '#facc15', 0.6);
        drawObject(ctx, 'golden', p.x, y);
        const tw = (Math.sin(this.clock * 6) + 1) / 2;
        star(ctx, p.x + 6, y - 8, 2 + tw * 1.5, '#ffffff');
        break;
      }
      case 'buddy':
        glow(ctx, p.x, y, 14, '#f472b6', 0.35);
        this.drawBarrel(ctx, p.x, y, 0, '#b45309', 'buddy');
        break;
      case 'mystery':
        this.drawMysteryBox(ctx, p.x, p.y);
        break;
      case 'switch': {
        const open = p.action === 'open';
        const c = open ? '#22c55e' : '#ef4444';
        this.drawBarrel(ctx, p.x, y, 0, dark(c, 0.15));
        glow(ctx, p.x, y, 14, c, 0.35);
        text(ctx, open ? '✔' : '✖', p.x, y + 0.5, '#ffffff', 9, 'center', '900');
        break;
      }
      case 'chase': {
        const c = p.sign > 0 ? '#22c55e' : '#ef4444';
        this.drawBarrel(ctx, p.x, y, 0, dark(c, 0.2));
        text(ctx, p.sign > 0 ? '+' : '−', p.x, y + 0.5, '#ffffff', 12, 'center', '900');
        break;
      }
      case 'power':
        drawPowerBarrel(ctx, p.x, y, p.power, this.clock);
        break;
      case 'flare':
        drawFlareBarrel(ctx, p.x, y, this.clock);
        break;
      case 'plunger':
        drawPlunger(ctx, p.x, y, this.clock);
        break;
      case 'arrow':
        drawArrowBarrel(ctx, p.x, y, p.dir);
        break;
    }
  }

  /** A round barrel; `cell` lets the objects sheet replace the plain rolling or buddy barrel. */
  private drawBarrel(
    ctx: Ctx2D,
    x: number,
    y: number,
    spin: number,
    body: string,
    cell?: 'barrel' | 'buddy',
  ) {
    const r = BARREL_RADIUS;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    if (cell && drawObjectCell(ctx, cell)) {
      ctx.restore();
      return;
    }
    drawRoundBarrelArt(ctx, body);
    ctx.restore();
    circle(ctx, x - r * 0.35, y - r * 0.4, r * 0.22, alpha('#ffffff', 0.25));
    if (cell === 'buddy') drawHeart(ctx, x, y, 3.4, '#f472b6');
  }

  /** The mystery box, bobbing gently with a shine sweeping across it now and then. */
  private drawMysteryBox(ctx: Ctx2D, x: number, groundY: number) {
    const still = this.reduced;
    const y = groundY - (still ? 0 : Math.abs(Math.sin(this.clock * 2.4)) * 2.5);
    glow(ctx, x, y, 26, '#fde047', 0.35 + (still ? 0 : 0.12 * Math.sin(this.clock * 4)));
    oval(ctx, x, groundY + MYSTERY_BOX_HALF, MYSTERY_BOX_HALF, 2.5, alpha('#000000', 0.25));
    drawObject(ctx, 'mystery', x, y);
    const sweep = (this.clock * 0.6) % 1.6;
    if (!still && sweep < 1) {
      const h = MYSTERY_BOX_HALF;
      const sx = x - h - 6 + sweep * (h * 2 + 12);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - h, y - h, h * 2, h * 2);
      ctx.clip();
      poly(ctx, [sx - 3, y + h, sx + 3, y + h, sx + 9, y - h, sx + 3, y - h], alpha('#ffffff', 0.45));
      ctx.restore();
    }
  }

  /** A short streak behind a coin the magnet is pulling in. */
  private drawCoinTrail(ctx: Ctx2D, p: Extract<Pickup, { kind: 'coin' }>) {
    const dx = p.x - (p.homeX ?? p.x);
    const dy = p.y - (p.homeY ?? p.y);
    const d = Math.hypot(dx, dy);
    if (d < 1) return;
    const len = Math.min(18, d);
    for (let i = 3; i >= 1; i--) {
      const k = (len * i) / 3 / d;
      circle(ctx, p.x - dx * k, p.y - dy * k, 3.6 - i * 0.8, alpha('#fde047', 0.5 - i * 0.12));
    }
  }

  /** Found friends popping out of their broken box with a "!". */
  private drawBoxPops(ctx: Ctx2D, step: number) {
    for (const pop of this.boxPops) {
      pop.age += step;
      const t = Math.min(1, pop.age / BOX_POP_SEC);
      const rise = Math.min(1, pop.age / 0.35);
      const y = pop.y - 6 - (1 - (1 - rise) ** 3) * 26;
      const fade = t > 0.75 ? (1 - t) / 0.25 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      glow(ctx, pop.x, y - 8, 26, '#fde047', 0.5);
      drawRider(ctx, pop.friendId, RIDER_FRAME.handsUp, pop.x, y);
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#111827';
      const bang = y - 34 - (this.reduced ? 0 : Math.abs(Math.sin(pop.age * 9)) * 3);
      ctx.strokeText('!', pop.x + 10, bang);
      ctx.fillStyle = '#fde047';
      ctx.fillText('!', pop.x + 10, bang);
      ctx.restore();
    }
    this.boxPops = this.boxPops.filter((pop) => pop.age < BOX_POP_SEC);
  }

  private drawDizzy(ctx: Ctx2D, x: number, y: number) {
    const cell = hasEffectCell('dizzy');
    for (let i = 0; i < 3; i++) {
      const a = this.clock * 5 + (i * TAU) / 3;
      const sx = x + Math.cos(a) * 10;
      const sy = y + Math.sin(a) * 3;
      if (cell) {
        ctx.save();
        ctx.translate(sx, sy);
        drawEffectCell(ctx, 'dizzy', 4.8);
        ctx.restore();
      } else drawDizzyStarArt(ctx, sx, sy);
    }
  }

  private drawVillain(ctx: Ctx2D, villain: VillainId, x: number, y: number) {
    const hover = Math.sin(this.clock * 4) * 2;
    ctx.save();
    ctx.translate(x, y + hover);
    if (villain === 'yvolanda') {
      // A bubbling goo cauldron on a jet of goo.
      poly(ctx, [-10, 10, 10, 10, 5, 24, -5, 24], alpha('#a855f7', 0.6));
      oval(ctx, 0, 4, 19, 10, '#1f2937');
      rect(ctx, -19, -5, 38, 6, '#374151');
      oval(ctx, 0, -3, 17, 3, '#d946ef');
      for (let i = 0; i < 3; i++)
        circle(ctx, -10 + i * 10, -5 - ((Math.floor(this.clock * 4) + i) % 2) * 2, 2.2, '#f0abfc');
      drawRider(ctx, villain, RIDER_FRAME.handsUp, 0, -4);
    } else {
      // A spiky black cart patched with every friend's colour.
      poly(ctx, [-22, -6, 22, -6, 18, 8, -18, 8], '#18181b');
      const stripes = [
        '#06B6D4',
        '#38BDF8',
        '#1E3A8A',
        '#EAB308',
        '#A855F7',
        '#D97706',
        '#EF4444',
        '#22D3EE',
      ];
      stripes.forEach((c, i) => {
        rect(ctx, -18 + i * 4.5, 0, 4.5, 3, c);
      });
      for (let i = 0; i < 5; i++)
        poly(ctx, [-20 + i * 10, -6, -16 + i * 10, -6, -18 + i * 10, -12], '#71717a');
      circle(ctx, -12, 10, 3.5, '#3f3f46');
      circle(ctx, 12, 10, 3.5, '#3f3f46');
      drawRider(ctx, villain, RIDER_FRAME.handsUp, 2, -5);
    }
    ctx.restore();
    glow(ctx, x, y, 40, '#a855f7', 0.18);
  }

  /**
   * The bailed driver: a hop up and forward off the front seat with a flip (carried by the car's momentum),
   * then the canopy opens and they drift down and back. Reduced motion skips the hop.
   */
  private drawParachute(ctx: Ctx2D, chute: Parachute, reducedMotion: boolean) {
    const { riderId: id, age } = chute;
    const hop = !reducedMotion && this.ejectSpeed !== null;
    let dx = 0;
    let dy = -CHUTE_LIFT;
    let spin = 0;
    let open = Math.min(1, age / 0.25);
    if (hop) {
      const speed = this.ejectSpeed ?? 0;
      const t = Math.min(1, age / EJECT_HOP_SEC);
      dx = (speed + EJECT_KICK) * EJECT_TAU * (1 - Math.exp(-age / EJECT_TAU));
      dy = -CHUTE_LIFT * smoothstep(t) - 16 * Math.sin(Math.PI * t);
      spin = -TAU * smoothstep(t);
      open = Math.max(0, Math.min(1, (age - EJECT_HOP_SEC) / 0.25));
    }
    const sway = open > 0 ? Math.sin(age * 3) * 0.15 * open : 0;
    ctx.save();
    ctx.translate(chute.x + dx, chute.y + dy);
    ctx.rotate(sway + spin);
    const r = 14 * open;
    const cy = -30;
    if (r > 1) {
      ctx.beginPath();
      ctx.arc(0, cy, r, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      for (let i = 0; i < 4; i += 2) {
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.arc(0, cy, r, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4);
        ctx.closePath();
        ctx.fillStyle = '#ef4444';
        ctx.fill();
      }
      for (const sx of [-r, -r / 2, r / 2, r]) line(ctx, sx, cy, 0, -14, alpha('#e2e8f0', 0.9), 0.6);
    }
    drawRider(ctx, id, RIDER_FRAME.scared, 0, 0);
    ctx.restore();
  }

  private drawPlayer(ctx: Ctx2D, state: GameState, opts: RenderOptions) {
    const car = state.car;
    // Loaded into a cannon: the barrel hides the car.
    if (car.surface === 'cannon') return;
    const still = opts.reducedMotion || opts.paused;
    if (state.power) drawAuraBack(ctx, car.x, car.y, state.power, this.clock, still);
    const blinking = car.invuln > 0 && !opts.reducedMotion && Math.floor(this.clock * 14) % 2 === 0;
    const frame: RiderFrame =
      car.invuln > 0.6 ||
      state.phase === 'crashed' ||
      state.phase === 'respawn' ||
      (car.surface === 'air' && car.vy > 260)
        ? RIDER_FRAME.scared
        : car.handsUp > 0
          ? RIDER_FRAME.handsUp
          : RIDER_FRAME.riding;
    // Speed lines while boosted.
    if (car.boostTimer > 0 || car.burstTimer > 0) {
      for (let i = 0; i < 5; i++) {
        const yy = car.y - 10 + i * 5;
        const len = 18 + hash(i + Math.floor(this.clock * 20)) * 20;
        line(
          ctx,
          car.x - 24 - len,
          yy,
          car.x - 22,
          yy,
          alpha(car.boostTimer > 0 ? '#67e8f9' : '#fde047', 0.6),
          1.2,
        );
      }
    }
    ctx.save();
    if (car.invuln > 0) ctx.globalAlpha = blinking ? 0.35 : opts.reducedMotion ? 0.7 : 1;
    drawCoasterCar(ctx, {
      x: car.x,
      y: car.y,
      angle: car.angle,
      inverted: car.inverted,
      front: state.seats.front,
      back: state.seats.back,
      frame,
      body: PLAYER_CAR,
      golden: this.golden,
      sheet: 'player',
      wheelSpin: car.x / 4,
      clock: this.clock,
      headlight: state.dark,
      frontSlide: this.seatSlide > 0 ? 1 - this.seatSlide / SEAT_SLIDE_SEC : 1,
    });
    ctx.restore();
    if (state.shield) {
      const pulse = opts.reducedMotion ? 0 : Math.sin(this.clock * 8) * 1.5;
      ctx.save();
      ctx.translate(car.x, car.y - 6);
      const drawn = drawEffectCell(ctx, 'shield', (30 + pulse) * 2, (24 + pulse) * 2);
      ctx.restore();
      if (!drawn) drawShieldArt(ctx, car.x, car.y - 6, 30 + pulse, 24 + pulse);
    }
    if (state.power) drawAuraFront(ctx, car.x, car.y, state.power, this.clock, still);
  }

  private emitWheelSparks(state: GameState, step: number, theme: ThemeSpec) {
    if (step <= 0 || state.phase !== 'ride') return;
    const car = state.car;
    if (car.surface === 'air') return;
    const braking = state.prevInput.lean === -1;
    const onRail = car.surface !== 'ground';
    const rate = (onRail ? 30 : 6) + (braking ? 40 : 0) + (car.boostTimer > 0 ? 20 : 0);
    let n = rate * step;
    const dir = car.inverted ? -1 : 1;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n -= 1;
      for (const wx of [-12, 12]) {
        const cos = Math.cos(car.angle);
        const sin = Math.sin(car.angle);
        const lx = wx;
        const ly = (CAR_HALF_H - 1) * dir;
        this.add({
          x: car.x + lx * cos - ly * sin,
          y: car.y + lx * sin + ly * cos,
          vx: -60 - Math.random() * 80,
          vy: (-40 - Math.random() * 60) * dir,
          life: 0,
          max: 0.25 + Math.random() * 0.2,
          color: Math.random() < 0.5 ? theme.spark : '#ffffff',
          size: 1,
          kind: 'spark',
        });
      }
    }
  }

  private updateParticles(step: number) {
    if (step <= 0) return;
    for (const p of this.particles) {
      p.life += step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      if (p.kind === 'debris' || p.kind === 'spark' || p.kind === 'confetti')
        p.vy += (p.kind === 'confetti' ? 220 : 500) * step;
      if (p.kind === 'puff') {
        p.vx *= 0.9;
        p.vy *= 0.9;
      }
      if (p.kind === 'confetti') p.vx *= 0.98;
      if (p.spin !== undefined) p.spin += step * 8;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
  }

  private drawParticles(ctx: Ctx2D) {
    for (const p of this.particles) {
      const t = 1 - p.life / p.max;
      if (p.kind === 'text') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 2);
        ctx.font = `900 ${p.size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#111827';
        ctx.strokeText(p.label ?? '', p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.label ?? '', p.x, p.y);
        ctx.restore();
        continue;
      }
      const look = { x: p.x, y: p.y, vx: p.vx, vy: p.vy, t, color: p.color, size: p.size, spin: p.spin ?? 0 };
      if (hasEffectCell(p.kind)) this.drawParticleCell(ctx, p.kind, look);
      else drawParticleArt(ctx, p.kind, look);
    }
  }

  private drawParticleCell(ctx: Ctx2D, kind: ParticleKind, p: Parameters<typeof particleSpan>[1]) {
    const span = particleSpan(kind, p);
    ctx.save();
    ctx.globalAlpha = particleAlpha(kind, p.t);
    ctx.translate(p.x, p.y);
    if (kind === 'spark') ctx.rotate(Math.atan2(p.vy, p.vx));
    else if (kind === 'debris' || kind === 'confetti') ctx.rotate(p.spin);
    const h =
      kind === 'spark'
        ? Math.max(2, p.size * 2)
        : kind === 'debris'
          ? span / 2
          : kind === 'confetti'
            ? span / 3
            : span;
    drawEffectCell(ctx, kind, span, h, p.color);
    ctx.restore();
  }

  /** The dark-tunnel overlay: everything dim except the headlight cone and a glow around the car. */
  private drawDarkness(ctx: Ctx2D, state: GameState) {
    if (!this.dark) this.dark = offscreen(VIEW_WIDTH, VIEW_HEIGHT, this.res);
    const car = state.car;
    const sx = car.x - this.camX;
    const sy = car.y - this.camY;
    if (!this.dark) {
      rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#000000', 0.6));
      return;
    }
    const [canvas, d] = this.dark;
    d.setTransform(this.res, 0, 0, this.res, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    // A Flare Barrel floods the tunnel with light, fading back to dark over its last stretch.
    const flare = state.flareTimer > 0 ? Math.min(1, state.flareTimer / Math.min(1.2, FLARE_SEC)) : 0;
    rect(d, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#05030a', 0.9 * (1 - flare * 0.85)));
    d.globalCompositeOperation = 'destination-out';
    const ambient = d.createRadialGradient(sx, sy, 0, sx, sy, 52);
    ambient.addColorStop(0, 'rgba(0,0,0,1)');
    ambient.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = ambient;
    d.fillRect(sx - 60, sy - 60, 120, 120);
    const a = car.inverted ? -car.angle : car.angle;
    const len = 250;
    const hx = sx + Math.cos(car.angle) * 18;
    const hy = sy + Math.sin(car.angle) * 18 + (car.inverted ? 4 : -2);
    const cone = d.createRadialGradient(hx, hy, 6, hx, hy, len);
    cone.addColorStop(0, 'rgba(0,0,0,1)');
    cone.addColorStop(0.7, 'rgba(0,0,0,0.7)');
    cone.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = cone;
    d.beginPath();
    d.moveTo(hx, hy);
    d.arc(hx, hy, len, a - 0.36 + 0.08, a + 0.36 + 0.08);
    d.closePath();
    d.fill();
    // Glowing switch barrels and signs punch through the dark.
    for (const p of state.track.pickups) {
      if (p.taken || !GLOWING_PICKUPS.has(p.kind)) continue;
      const px = p.x - this.camX;
      if (px < -20 || px > VIEW_WIDTH + 20) continue;
      const g = d.createRadialGradient(px, p.y - this.camY, 0, px, p.y - this.camY, 20);
      g.addColorStop(0, 'rgba(0,0,0,0.9)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(px - 20, p.y - this.camY - 20, 40, 40);
    }
    for (const s of state.track.signs) {
      const px = s.x - this.camX;
      if (px < -20 || px > VIEW_WIDTH + 20) continue;
      const g = d.createRadialGradient(px, s.y - 30 - this.camY, 0, px, s.y - 30 - this.camY, 18);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(px - 18, s.y - 48 - this.camY, 36, 36);
    }
    d.globalCompositeOperation = 'source-over';
    ctx.drawImage(canvas, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (flare > 0) rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#fef3c7', 0.08 * flare));
    // Neon tunnel ribs along the top edge.
    const rib = 64;
    for (let x = -((this.camX * 0.9) % rib); x < VIEW_WIDTH; x += rib) {
      ctx.beginPath();
      ctx.arc(x, 380, 330, Math.PI * 1.38, Math.PI * 1.62);
      ctx.strokeStyle = alpha('#a855f7', 0.25);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function findSeg(segs: readonly Segment[], x: number): Segment | null {
  let lo = 0;
  let hi = segs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = segs[mid];
    if (x < s.x0) hi = mid - 1;
    else if (x > s.x1) lo = mid + 1;
    else return s;
  }
  return null;
}

/** Strokes a polyline offset `dy` px down. */
function stroke(ctx: Ctx2D, pts: readonly number[], dy: number, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1] + dy);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1] + dy);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** A smooth max(0, d): 0 well below zero, d well above, a parabola across ±`w` (no kink, no jump). */
function softPlus(d: number, w: number): number {
  if (d <= -w) return 0;
  if (d >= w) return d;
  return (d + w) ** 2 / (4 * w);
}

/** An object's sheet cell (or its procedural art) centred on (`x`, `y`). */
function drawObject(ctx: Ctx2D, id: ObjectCellId, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  if (!drawObjectCell(ctx, id)) drawObjectArt(ctx, id);
  ctx.restore();
}

export type CarLook = {
  x: number;
  y: number;
  angle: number;
  inverted: boolean;
  front: RiderId;
  back: RiderId | null;
  frame: RiderFrame;
  body: string;
  golden: boolean;
  wheelSpin: number;
  clock: number;
  headlight?: boolean;
  /** 0 → 1 while the front rider slides up from the back seat (after the driver bails); default 1. */
  frontSlide?: number;
  /** Which drop-in sheet to use (the golden car always uses `golden`). */
  sheet: CarSheetId;
};

/**
 * The 2-seat coaster car centred on (`x`, `y`), tilted with the track; flipped upside down under ceiling
 * rails. Back rider sits behind, the front rider (the active role) up by the nose. Each layer comes from the
 * car's drop-in sheet when one is loaded, otherwise from the procedural art.
 */
export function drawCoasterCar(ctx: Ctx2D, look: CarLook) {
  ctx.save();
  ctx.translate(look.x, look.y);
  ctx.rotate(look.angle);
  if (look.inverted) ctx.scale(1, -1);
  const paint = { body: look.golden ? '#facc15' : look.body, golden: look.golden };
  const sheet = carSheetFor(look.golden ? 'golden' : look.sheet);
  const cell = (index: number, x: number, y: number) => {
    if (!sheet) return;
    const cw = sheet.width / 3;
    ctx.drawImage(sheet, cw * index, 0, cw, sheet.height, x, y, CAR_CELL.width, CAR_CELL.height);
  };
  if (sheet) cell(0, -CAR_CELL.originX, -CAR_CELL.originY);
  else drawCarBackArt(ctx, paint);
  // Riders (hip points sit inside the tub).
  if (look.back) drawRider(ctx, look.back, look.frame, CAR_SEATS.back.x, CAR_SEATS.back.y);
  const slide = smoothstep(Math.min(1, Math.max(0, look.frontSlide ?? 1)));
  const frontX = CAR_SEATS.back.x + (CAR_SEATS.front.x - CAR_SEATS.back.x) * slide;
  drawRider(ctx, look.front, look.frame, frontX, CAR_SEATS.front.y);
  if (sheet) cell(1, -CAR_CELL.originX, -CAR_CELL.originY);
  else drawCarBodyArt(ctx, paint);
  if (look.headlight) glow(ctx, 21, 0, 8, '#fef9c3', 0.8);
  for (const hub of CAR_HUBS) {
    const spin = look.wheelSpin + hub.x;
    ctx.save();
    ctx.translate(hub.x, hub.y);
    if (sheet) {
      ctx.rotate(spin);
      cell(2, -CAR_CELL.width / 2, -CAR_CELL.height / 2);
    } else drawWheelArt(ctx, spin);
    ctx.restore();
  }
  if (look.golden) {
    const tw = (Math.sin(look.clock * 5) + 1) / 2;
    star(ctx, 8, -3, 1 + tw * 1.4, '#ffffff');
  }
  ctx.restore();
}
