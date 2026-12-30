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
  FLAME_HEIGHT,
  FLAME_WIDTH,
  GATE_HEIGHT,
  LIFT_SEC,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../engine/constants';
import { flamePhase } from '../engine/simulation';
import { THEMES, type ThemeSpec } from '../engine/themes';
import { railY, segmentY } from '../engine/trackBuilder';
import type {
  FriendId,
  GameEvent,
  GameState,
  Letter,
  Pickup,
  Rail,
  Segment,
  SignKind,
  VillainId,
} from '../engine/types';
import { drawBackdrop } from './backdrops';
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
  offscreen,
  oval,
  poly,
  rect,
  roundRect,
  star,
  TAU,
  text,
} from './draw';
import { drawRider, RIDER_FRAME, type RiderFrame } from './riders';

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

/** Colours for the T-A-R-D-E tokens (also used by the HUD tracker). */
export const LETTER_COLORS: Record<Letter, string> = {
  T: '#ef4444',
  A: '#f97316',
  R: '#22c55e',
  D: '#3b82f6',
  E: '#a855f7',
};

/** Body colours of the 3 rival carts. */
export const RIVAL_COLORS = ['#ef4444', '#22c55e', '#a855f7'] as const;
export const PLAYER_CAR = '#e11d48';
const MAX_PARTICLES = 260;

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
  private flash = 0;
  private flashColor = '#ffffff';
  private shake = 0;
  private gateOpen = new Map<number, number>();
  private dark: [HTMLCanvasElement, Ctx2D] | null = null;
  readonly res: number;

  constructor(res = 2) {
    this.res = res;
  }

  /** Resets per-ride visual state (camera, particles, gate animations). */
  reset() {
    this.camReady = false;
    this.particles = [];
    this.flash = 0;
    this.shake = 0;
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
          this.burst(e.x, e.y, 14, 'debris', e.cause === 'flame' ? '#f97316' : '#92400e', 140);
          if (!reducedMotion) this.shake = 0.25;
          break;
        case 'buddyLost':
          this.burst(e.x, e.y, 10, 'puff', '#f8fafc', 60);
          break;
        case 'buddyBack':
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
          this.burst(e.x, e.y, 8, 'star', '#fde047', 100);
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
    const car = state.car;
    const theme = THEMES[state.theme];
    // Camera: the car rides 150 px from the left; vertical drift follows it gently.
    const targetY = Math.max(-34, Math.min(28, (car.y - 205) * 0.45));
    if (!this.camReady) {
      this.camY = targetY;
      this.camReady = true;
    } else this.camY += (targetY - this.camY) * Math.min(1, step * 4);
    this.camX = car.x - CAMERA_LEAD_X;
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
    this.drawTrestles(ctx, state, theme, x0, x1);
    for (const rail of state.track.rails)
      if (rail.x1 > x0 && rail.x0 < x1) this.drawAuxRail(ctx, rail, theme, state);
    this.drawDeck(ctx, state, theme, x0, x1);
    this.drawLiftChain(ctx, state, theme);
    for (const sign of state.track.signs)
      if (sign.x > x0 && sign.x < x1) this.drawSign(ctx, sign.x, sign.y, sign.kind);
    this.drawArches(ctx, state, x0, x1);
    for (const gate of state.track.gates) if (gate.x > x0 && gate.x < x1) this.drawGate(ctx, gate, step);
    for (const bumper of state.track.bumpers)
      if (bumper.x > x0 && bumper.x < x1) this.drawBumper(ctx, bumper.x, bumper.y, bumper.width);
    for (const vent of state.track.vents)
      if (vent.x > x0 && vent.x < x1) this.drawVent(ctx, vent, state.time);
    for (const p of state.track.pickups) if (!p.taken && p.x > x0 && p.x < x1) this.drawPickup(ctx, p);
    for (const b of state.track.barrels)
      if (!b.done && b.x > x0 && b.x < x1) this.drawBarrel(ctx, b.x, b.y, b.spin, '#92400e');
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
        wheelSpin: rival.x / 4,
        clock: this.clock,
      });
      if (rival.stun > 0) this.drawDizzy(ctx, rival.x, rival.y - 30);
    }
    if (state.chase) this.drawVillain(ctx, state.chase.villain, state.chase.villainX, state.chase.villainY);
    if (state.parachute)
      this.drawParachute(
        ctx,
        state.parachute.riderId,
        state.parachute.x,
        state.parachute.y,
        state.parachute.age,
      );
    this.drawPlayer(ctx, state, opts);
    this.drawParticles(ctx);
    ctx.restore();

    if (state.dark) this.drawDarkness(ctx, state);
    if (state.phase === 'lift') {
      const t = Math.min(1, state.phaseTime / LIFT_SEC);
      rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#000000', 0.25 * (1 - t)));
    }
    if (this.flash > 0) rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha(this.flashColor, this.flash * 0.85));
  }

  // --- World pieces ----------------------------------------------------------------------------------------

  /** The misty depth under the trestles: sea, dusk fog, snow cloud or city glow. */
  private drawAbyss(ctx: Ctx2D, theme: ThemeSpec) {
    const top = 300;
    const g = ctx.createLinearGradient(0, top, 0, VIEW_HEIGHT + 60);
    const tint =
      theme.id === 'boardwalk'
        ? '#0ea5e9'
        : theme.id === 'midway'
          ? '#2e1065'
          : theme.id === 'alpine'
            ? '#e2e8f0'
            : '#3b0764';
    g.addColorStop(0, alpha(tint, 0));
    g.addColorStop(0.5, alpha(tint, 0.55));
    g.addColorStop(1, alpha(dark(tint, 0.3), 0.95));
    ctx.fillStyle = g;
    ctx.fillRect(this.camX - 10, top, VIEW_WIDTH + 20, VIEW_HEIGHT + 80);
  }

  private drawTrestles(ctx: Ctx2D, state: GameState, theme: ThemeSpec, x0: number, x1: number) {
    const style = theme.trackStyle;
    const spacing = style === 'steel' ? 40 : style === 'neon' ? 48 : 32;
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
      const a = Math.max(seg.x0, x0);
      const b = Math.min(seg.x1, x1);
      const pts: number[] = [];
      for (let x = a; x < b; x += 5) pts.push(x, segmentY(seg, x));
      pts.push(b, segmentY(seg, b));
      // Ties.
      const tie =
        style === 'wood' ? '#78350f' : style === 'ice' ? '#bae6fd' : style === 'neon' ? '#1f2937' : '#334155';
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

  private drawBoostStrip(ctx: Ctx2D, seg: Segment, a: number, b: number) {
    const phase = (this.clock * 60) % 16;
    for (let x = Math.ceil((a - phase) / 16) * 16 + phase; x < b - 4; x += 16) {
      const y = segmentY(seg, x) - 3;
      glow(ctx, x, y, 8, '#22d3ee', 0.35);
      poly(ctx, [x - 4, y - 3, x, y - 3, x + 4, y, x, y + 3, x - 4, y + 3, x, y], '#67e8f9');
    }
  }

  private drawLiftChain(ctx: Ctx2D, state: GameState, theme: ThemeSpec) {
    const start = state.track.startX;
    const seg = findSeg(state.track.segments, start + 1);
    if (!seg || start + 80 < this.camX - 20) return;
    const move = state.phase === 'lift' ? (this.clock * 40) % 6 : 0;
    for (let x = start + move; x < start + 80; x += 6) {
      const s = findSeg(state.track.segments, x);
      if (!s) continue;
      const y = segmentY(s, x);
      rect(ctx, x - 1.5, y - 1.5, 3, 2, '#1f2937');
    }
    const s0 = findSeg(state.track.segments, start + 80);
    if (s0) {
      const y = segmentY(s0, start + 80);
      circle(ctx, start + 80, y + 2, 4, dark(theme.railShade, 0.2), '#111827');
    }
  }

  private drawAuxRail(ctx: Ctx2D, rail: Rail, theme: ThemeSpec, state: GameState) {
    const a = Math.max(rail.x0, this.camX - 60);
    const b = Math.min(rail.x1, this.camX + VIEW_WIDTH + 60);
    const style = theme.trackStyle;
    const color = theme.auxRail;
    if (rail.kind === 'ceiling') {
      // Hangers to the sky, an I-beam, and the running rail the car latches under.
      for (let x = Math.ceil(a / 40) * 40; x <= b; x += 40) {
        const y = railY(rail, x);
        line(ctx, x, y - 6, x, this.camY - 20, alpha(dark(color, 0.3), 0.9), 1.5);
      }
      const y0 = railY(rail, a);
      const y1 = railY(rail, b);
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
        const y = railY(rail, x);
        rect(ctx, x - 1, y - 5, 2, 4, dark(color, 0.45));
      }
    } else {
      for (let x = Math.ceil(a / 44) * 44; x <= b; x += 44) {
        const y = railY(rail, x);
        const g = findSeg(state.track.segments, x);
        const to = g && g.kind !== 'gap' ? segmentY(g, x) : this.camY + VIEW_HEIGHT + 20;
        rect(ctx, x - 1.5, y + 4, 3, to - y - 4, alpha(dark(theme.trestle, 0.1), 0.95));
      }
      const y0 = railY(rail, a);
      const y1 = railY(rail, b);
      for (let x = Math.ceil(a / 9) * 9; x <= b; x += 9)
        rect(ctx, x - 1.5, railY(rail, x) + 1, 3, 5, dark(color, 0.45));
      line(ctx, a, y0 + 5, b, y1 + 5, dark(color, 0.3), 2);
      if (style === 'neon') line(ctx, a, y0, b, y1, alpha(color, 0.3), 6);
      line(ctx, a, y0, b, y1, dark(color, 0.2), 3.4);
      line(ctx, a, y0 - 0.6, b, y1 - 0.6, color, 2);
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
        const w = Math.abs(Math.cos(this.clock * 4 + p.x * 0.03));
        oval(ctx, p.x, p.y, Math.max(1, 4.6 * w), 4.6, '#b45309');
        oval(ctx, p.x, p.y, Math.max(0.8, 3.8 * w), 3.8, '#facc15');
        if (w > 0.4) rect(ctx, p.x - 0.6 * w, p.y - 2.4, 1.2 * w, 4.8, '#fef08a');
        break;
      }
      case 'letter': {
        const c = LETTER_COLORS[p.letter];
        glow(ctx, p.x, y, 16, c, 0.45);
        roundRect(ctx, p.x - 7, y - 8, 14, 16, 3, c, '#ffffff');
        text(ctx, p.letter, p.x, y + 0.5, '#ffffff', 11, 'center', '900');
        break;
      }
      case 'golden': {
        glow(ctx, p.x, y, 22, '#facc15', 0.6);
        roundRect(ctx, p.x - 6, y - 6, 10, 12, 2, '#facc15', '#a16207');
        ctx.beginPath();
        ctx.arc(p.x + 4.5, y, 3.2, -Math.PI / 2, Math.PI / 2);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();
        rect(ctx, p.x - 4.5, y - 4.5, 2, 9, '#fef9c3');
        const tw = (Math.sin(this.clock * 6) + 1) / 2;
        star(ctx, p.x + 6, y - 8, 2 + tw * 1.5, '#ffffff');
        break;
      }
      case 'buddy':
        this.drawBarrel(ctx, p.x, y, 0, '#b45309');
        glow(ctx, p.x, y, 14, '#f472b6', 0.35);
        drawHeart(ctx, p.x, y, 3.4, '#f472b6');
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
    }
  }

  private drawBarrel(ctx: Ctx2D, x: number, y: number, spin: number, body: string) {
    const r = BARREL_RADIUS;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    circle(ctx, 0, 0, r, body, '#451a03', 1);
    circle(ctx, 0, 0, r * 0.62, 'transparent', alpha('#451a03', 0.7), 1.2);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      line(
        ctx,
        Math.cos(a) * r * 0.62,
        Math.sin(a) * r * 0.62,
        Math.cos(a) * r,
        Math.sin(a) * r,
        alpha('#451a03', 0.7),
        1,
      );
    }
    ctx.restore();
    circle(ctx, x - r * 0.35, y - r * 0.4, r * 0.22, alpha('#ffffff', 0.25));
  }

  private drawDizzy(ctx: Ctx2D, x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const a = this.clock * 5 + (i * TAU) / 3;
      star(ctx, x + Math.cos(a) * 10, y + Math.sin(a) * 3, 2.4, '#fde047');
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

  private drawParachute(ctx: Ctx2D, id: FriendId, x: number, y: number, age: number) {
    const open = Math.min(1, age / 0.25);
    const sway = Math.sin(age * 3) * 0.15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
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
    const blinking = car.invuln > 0 && !opts.reducedMotion && Math.floor(this.clock * 14) % 2 === 0;
    const frame: RiderFrame =
      car.invuln > 0.6 || state.phase === 'respawn' || (car.surface === 'air' && car.vy > 260)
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
      wheelSpin: car.x / 4,
      clock: this.clock,
      headlight: state.dark,
    });
    ctx.restore();
    if (state.shield) {
      const pulse = opts.reducedMotion ? 0 : Math.sin(this.clock * 8) * 1.5;
      ctx.beginPath();
      ctx.ellipse(car.x, car.y - 6, 30 + pulse, 24 + pulse, 0, 0, TAU);
      ctx.strokeStyle = alpha('#67e8f9', 0.8);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = alpha('#67e8f9', 0.12);
      ctx.fill();
    }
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
      switch (p.kind) {
        case 'spark':
          line(ctx, p.x, p.y, p.x - p.vx * 0.02, p.y - p.vy * 0.02, alpha(p.color, t), p.size);
          break;
        case 'debris':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin ?? 0);
          rect(ctx, -p.size, -p.size / 2, p.size * 2, p.size, alpha(p.color, Math.min(1, t * 1.5)));
          ctx.restore();
          break;
        case 'puff':
          circle(ctx, p.x, p.y, p.size * (1.6 - t * 0.6), alpha(p.color, t * 0.6));
          break;
        case 'star':
          star(ctx, p.x, p.y, 2.6 * t + 0.6, alpha(p.color, t));
          break;
        case 'ring': {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + (1 - t) * 26, 0, TAU);
          ctx.strokeStyle = alpha(p.color, t);
          ctx.lineWidth = 2;
          ctx.stroke();
          break;
        }
        case 'text':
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
          break;
        case 'confetti':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin ?? 0);
          rect(ctx, -p.size, -p.size / 3, p.size * 2, (p.size * 2) / 3, alpha(p.color, Math.min(1, t * 2)));
          ctx.restore();
          break;
      }
    }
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
    rect(d, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, alpha('#05030a', 0.9));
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
      if (p.taken || (p.kind !== 'switch' && p.kind !== 'letter' && p.kind !== 'golden')) continue;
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

function drawHeart(ctx: Ctx2D, x: number, y: number, s: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x, y + s);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.5, x, y - s * 0.5);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.5, x + s * 1.6, y - s * 0.2, x, y + s);
  ctx.fillStyle = color;
  ctx.fill();
}

export type CarLook = {
  x: number;
  y: number;
  angle: number;
  inverted: boolean;
  front: FriendId;
  back: FriendId | null;
  frame: RiderFrame;
  body: string;
  golden: boolean;
  wheelSpin: number;
  clock: number;
  headlight?: boolean;
};

/**
 * The 2-seat coaster car centred on (`x`, `y`), tilted with the track; flipped upside down under ceiling
 * rails. Back rider sits behind, the front rider (the active role) up by the nose.
 */
export function drawCoasterCar(ctx: Ctx2D, look: CarLook) {
  ctx.save();
  ctx.translate(look.x, look.y);
  ctx.rotate(look.angle);
  if (look.inverted) ctx.scale(1, -1);
  const body = look.golden ? '#facc15' : look.body;
  const edge = look.golden ? '#a16207' : dark(body, 0.45);
  // Seat backs.
  roundRect(ctx, -17, -13, 6, 12, 2, dark(body, 0.5));
  roundRect(ctx, -3, -13, 6, 12, 2, dark(body, 0.5));
  // Riders (hip points sit inside the tub).
  if (look.back) drawRider(ctx, look.back, look.frame, -9, -2);
  drawRider(ctx, look.front, look.frame, 5, -2);
  // Lap bar.
  line(ctx, -6, -4, 13, -4, '#cbd5e1', 1.2);
  // Tub.
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(13, -5);
  ctx.quadraticCurveTo(21, -5, 21, 2);
  ctx.lineTo(19, 8);
  ctx.lineTo(-19, 8);
  ctx.quadraticCurveTo(-21, 8, -21, 5);
  ctx.closePath();
  if (look.golden) {
    const g = ctx.createLinearGradient(0, -5, 0, 8);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.5, '#facc15');
    g.addColorStop(1, '#ca8a04');
    ctx.fillStyle = g;
  } else ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  rect(ctx, -20, -5, 33, 1.6, light(body, 0.35));
  rect(ctx, -19, 2, 38, 2, look.golden ? '#fef9c3' : '#f8fafc');
  // Number plate / star decal.
  star(ctx, -12, -0.5, 2.6, look.golden ? '#fff7ed' : '#fde047');
  // Headlight at the nose.
  circle(ctx, 19.5, 0, 1.8, '#fef9c3');
  if (look.headlight) glow(ctx, 21, 0, 8, '#fef9c3', 0.8);
  // Chassis and rolimã wheels.
  rect(ctx, -17, 8, 34, 2, '#1f2937');
  for (const wx of [-12, 12]) {
    circle(ctx, wx, 9.5, 3.2, '#374151', '#111827');
    circle(ctx, wx, 9.5, 1.6, '#cbd5e1');
    const a = look.wheelSpin + wx;
    for (let i = 0; i < 3; i++) {
      const ang = a + (i * TAU) / 3;
      circle(ctx, wx + Math.cos(ang) * 2.2, 9.5 + Math.sin(ang) * 2.2, 0.55, '#e5e7eb');
    }
  }
  if (look.golden) {
    const tw = (Math.sin(look.clock * 5) + 1) / 2;
    star(ctx, 8, -3, 1 + tw * 1.4, '#ffffff');
  }
  ctx.restore();
}
