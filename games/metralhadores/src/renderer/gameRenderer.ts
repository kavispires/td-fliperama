/**
 * Draws one frame of Metralhadores on the 480×360 logical canvas (world y + 90 px of sky headroom) and turns
 * engine events into juice: goo, shake, flashes, popups and the multi-kill splash. Never mutates the engine.
 */

import { BOSSES } from '../engine/bosses';
import { CHARACTERS } from '../engine/characters';
import {
  CAGE_BOTTOM,
  CAGE_HEIGHT,
  CAGE_HP,
  CAGE_TOP,
  CAGE_WIDTH,
  CHIMNEY_BLOAT,
  FLOOR_Y,
  HEADROOM,
  LEAP_AIR,
  LEAP_TIME,
  LEAP_WARN,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from '../engine/constants';
import { QUARTERS } from '../engine/damage';
import { ENEMIES } from '../engine/enemies';
import type {
  BossId,
  Bullet,
  CharacterId,
  Enemy,
  EnemyKind,
  GameEvent,
  GameState,
  Zone,
} from '../engine/types';
import { WEAPONS } from '../engine/weapons';
import { zoneSpan } from '../engine/world';
import { drawBackdrop } from './backgrounds';
import { fallenY } from './corpseFall';
import {
  type EffectLayout,
  patchBand,
  patchRect,
  SHOT_EFFECTS,
  shotEffect,
  shotSize,
  stripPieces,
  ZONE_EFFECT_ID,
  ZONE_EFFECTS,
} from './effects';
import { GooSystem } from './goo';
import { hangerFlip } from './hangerFlip';
import type { Ctx2D } from './procedural';
import {
  CELL,
  cellOrigin,
  enemyCell,
  FOOT_PAD,
  GUN_CELL,
  GUN_PIVOT,
  gunCell,
  MONSTER_FRAME,
  MUZZLE_CELL,
  monsterFrame,
  muzzleFrame,
  PICKUP_CELL,
  PICKUP_FRAME,
  PLAYER_CELL,
  PLAYER_FRAME,
  type PlayerFrame,
  type SheetKey,
  sheetRows,
} from './sheets';
import { type EffectArt, SpriteBank } from './spriteBank';

const BIRDCAGE_PATH = 'fx/birdcage.png';

export type RenderOptions = { reducedMotion: boolean; paused: boolean };

/** Canvas words, supplied by the UI in the player's language. */
export type RenderLabels = {
  nat20: string;
  multiKill: (n: number) => string;
  clink: string;
};

const DEFAULT_LABELS: RenderLabels = {
  nat20: 'NAT 20!',
  multiKill: (n) => `MASSACRE ×${n}!`,
  clink: 'CLINK',
};

type Popup = {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  big: boolean;
};
type Boom = { active: boolean; x: number; y: number; r: number; life: number; chain: boolean };
type Mark = { active: boolean; x: number; y: number; life: number };
/** A dead mutant: its `burst` frame at the spot it died, then its `remains` on the floor. */
type Corpse = {
  active: boolean;
  key: SheetKey;
  cell: number;
  x: number;
  y: number;
  /** How far into the floor band the remains lie, so they sit on the ground with the goo stains, not on the wall line. */
  depth: number;
  facing: 1 | -1;
  age: number;
};

/** Seconds the death-burst frame shows before the remains settle. */
const BURST_TIME = 0.14;
/** How long remains lie on the floor (they fade over the last second); Exaggerated goo keeps them longer. */
const REMAINS_TIME = { standard: 3, exaggerated: 25 };
const MAX_CORPSES = 40;
/** Seconds a leap-in's landing dust lingers. */
const DUST_TIME = 0.45;

const pool = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);

function claimFree<T extends { active: boolean }>(items: T[]): T {
  return items.find((i) => !i.active) ?? items[0];
}

function gooOf(kind: string): string {
  return kind in ENEMIES
    ? ENEMIES[kind as EnemyKind].gooColor
    : (BOSSES[kind as keyof typeof BOSSES]?.gooColor ?? '#a3e635');
}

function sheetKeyOf(ev: Extract<GameEvent, { type: 'kill' }>): SheetKey {
  return ev.boss ? { kind: 'boss', id: ev.kind as BossId } : { kind: 'enemy', id: ev.kind as EnemyKind };
}

/** Seconds the freed friend squats after landing before cheering. */
const FREED_LAND_TIME = 0.16;

/** The airborne jump frame for a vertical speed (px/s, negative = rising). */
export function jumpFrame(vy: number): PlayerFrame {
  return vy < -40 ? 'jump_rise' : vy <= 60 ? 'jump_peak' : 'jump_fall';
}

export class MetralhadoresRenderer {
  readonly bank = new SpriteBank();
  readonly goo = new GooSystem();
  labels: RenderLabels = DEFAULT_LABELS;
  private shake = 0;
  private flash = 0;
  private flashColor = '#fff';
  private multi = { count: 0, life: 0 };
  private popups: Popup[] = pool(24, () => ({
    active: false,
    x: 0,
    y: 0,
    text: '',
    color: '#fff',
    life: 0,
    big: false,
  }));
  private corpses: Corpse[] = pool(MAX_CORPSES, () => ({
    active: false,
    key: { kind: 'enemy', id: 'piacava' } as SheetKey,
    cell: 0,
    x: 0,
    y: 0,
    depth: 0,
    facing: 1 as 1 | -1,
    age: 0,
  }));
  private corpseCursor = 0;
  private booms: Boom[] = pool(24, () => ({ active: false, x: 0, y: 0, r: 0, life: 0, chain: false }));
  private marks: Mark[] = pool(16, () => ({ active: false, x: 0, y: 0, life: 0 }));
  /** Dust kicked up where a tall mutant lands from its leap-in. */
  private dusts: { active: boolean; x: number; size: number; life: number }[] = pool(6, () => ({
    active: false,
    x: 0,
    size: 0,
    life: 0,
  }));
  private muzzle = { life: 0, x: 0, y: 0, angle: 0 };
  private clock = 0;
  /** Scratch cell for the rampage's gold-washed friend. */
  private tint: HTMLCanvasElement | null = null;
  private slowFrames = 0;
  private stageKey = -1;
  /** Seconds left on the throw and flinch poses. */
  private bombPose = 0;
  private hurtPose = 0;
  /** The friend dropping out of a broken birdcage, then cheering. */
  private freed = {
    active: false,
    id: 'flaviane' as CharacterId,
    x: 0,
    y: 0,
    vy: 0,
    land: 0,
  };

  constructor() {
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches)
      this.goo.trim = 0.7;
  }

  setExaggerated(on: boolean) {
    this.goo.exaggerated = on;
  }

  private popup(x: number, y: number, text: string, color: string, big = false) {
    Object.assign(claimFree(this.popups), { active: true, x, y, text, color, life: big ? 1.2 : 0.8, big });
  }

  private kick(amount: number, reducedMotion: boolean) {
    if (!reducedMotion) this.shake = Math.min(14, this.shake + amount);
  }

  private flashScreen(color: string, amount: number, reducedMotion: boolean) {
    this.flashColor = color;
    this.flash = Math.max(this.flash, reducedMotion ? amount * 0.3 : amount);
  }

  onEvents(events: readonly GameEvent[], s: GameState, reducedMotion: boolean) {
    for (const ev of events) {
      switch (ev.type) {
        case 'stage_start':
          this.goo.reset(s.cameraX);
          this.freed.active = false;
          for (const c of this.corpses) c.active = false;
          break;
        case 'shot':
          Object.assign(this.muzzle, { life: 0.05, x: ev.x, y: ev.y, angle: ev.angle });
          break;
        case 'enemy_hit': {
          let goo = '#d9f99d';
          let best = 40;
          for (const e of s.enemies) {
            const d = e.active ? Math.abs(e.x - ev.x) : 99;
            if (d < best) {
              best = d;
              goo = gooOf(e.kind);
            }
          }
          this.goo.spurt(ev.x, ev.y, goo);
          break;
        }
        case 'shot_down':
          this.goo.spurt(ev.x, ev.y, '#67e8f9');
          break;
        case 'clink':
          this.goo.spurt(ev.x, ev.y, '#e5e7eb');
          this.popup(ev.x, ev.y - 10, this.labels.clink, '#e5e7eb');
          break;
        case 'kill':
          this.addCorpse(ev);
          // `ev.size` is the hitbox's longer side in world px; the goo scale is ≈1 for a 22 px mutant.
          this.goo.burst(
            ev.x,
            ev.y,
            ev.goo,
            ev.gibs,
            Math.min(4, ev.size / 22),
            this.bank.palette(sheetKeyOf(ev)),
          );
          this.kick(ev.boss ? 10 : ev.elite ? 3 : 1, reducedMotion);
          if (ev.score >= 300) this.popup(ev.x, ev.y - 14, `+${ev.score}`, '#fde68a');
          if (ev.multi >= 5) this.multi = { count: ev.multi, life: 1.1 };
          break;
        case 'explosion':
          Object.assign(claimFree(this.booms), {
            active: true,
            x: ev.x,
            y: ev.y,
            r: ev.radius,
            life: 0.35,
            chain: ev.chain,
          });
          this.kick(ev.chain ? 5 : 3, reducedMotion);
          break;
        case 'telegraph':
          Object.assign(claimFree(this.marks), { active: true, x: ev.x, y: ev.y, life: 0.5 });
          break;
        case 'player_hurt':
          this.hurtPose = 0.3;
          this.kick(5, reducedMotion);
          this.flashScreen('#dc2626', 0.35, reducedMotion);
          break;
        case 'bomb':
          this.bombPose = 0.35;
          this.kick(12, reducedMotion);
          this.flashScreen('#fff7ed', 0.8, reducedMotion);
          break;
        case 'crate_break':
          this.goo.burst(ev.x, ev.y, '#a16207', ['plank', 'nail'], 0.6);
          break;
        case 'nat20':
          this.popup(ev.x, ev.y - 22, this.labels.nat20, '#c084fc', true);
          break;
        case 'boss_phase':
          this.flashScreen('#a855f7', 0.4, reducedMotion);
          this.kick(6, reducedMotion);
          break;
        case 'boss_defeated':
          this.goo.burst(
            ev.x,
            ev.y,
            gooOf(ev.bossId),
            ['gear', 'shard', 'eyeball'],
            4,
            this.bank.palette({ kind: 'boss', id: ev.bossId }),
          );
          this.kick(14, reducedMotion);
          this.flashScreen('#fff', 0.6, reducedMotion);
          break;
        case 'cage_break':
          this.goo.burst(ev.x, CAGE_TOP + CAGE_HEIGHT / 2, '#e5e7eb', ['bar', 'wire', 'feather'], 1.6);
          this.flashScreen(CHARACTERS[ev.characterId].color, 0.5, reducedMotion);
          Object.assign(this.freed, {
            active: true,
            id: ev.characterId,
            x: ev.x,
            y: CAGE_BOTTOM - 2,
            vy: -70,
            land: 0,
          });
          break;
        case 'tall_land':
          Object.assign(claimFree(this.dusts), { active: true, x: ev.x, size: ev.size, life: DUST_TIME });
          this.kick(4, reducedMotion);
          break;
        case 'finale':
          for (let i = 0; i < 4; i++)
            this.goo.burst(ev.x + (i - 1.5) * 20, ev.y, '#a855f7', ['shard', 'eyeball', 'hair'], 4);
          this.kick(14, reducedMotion);
          this.flashScreen('#f5d0fe', 0.9, reducedMotion);
          break;
        default:
          break;
      }
    }
  }

  render(ctx: Ctx2D, s: GameState, dt: number, opts: RenderOptions) {
    this.clock += dt;
    if (this.stageKey !== s.config.stageIndex * 1000 + s.config.seed) {
      this.stageKey = s.config.stageIndex * 1000 + s.config.seed;
      this.goo.reset(s.cameraX);
      this.freed.active = false;
      this.bombPose = 0;
      this.hurtPose = 0;
    }
    // Auto-trim particles when the frame rate dips below ~45 FPS.
    if (dt > 0) {
      this.slowFrames = dt > 1 / 45 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
      if (this.slowFrames > 90) this.goo.trim = 0.7;
    }
    this.goo.update(dt, s.cameraX);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.bombPose = Math.max(0, this.bombPose - dt);
    this.hurtPose = Math.max(0, this.hurtPose - dt);
    if (this.freed.active && this.freed.y < FLOOR_Y) {
      this.freed.vy += 700 * dt;
      this.freed.y = Math.min(FLOOR_Y, this.freed.y + this.freed.vy * dt);
      if (this.freed.y >= FLOOR_Y) this.freed.land = FREED_LAND_TIME;
    } else this.freed.land = Math.max(0, this.freed.land - dt);

    ctx.save();
    if (this.shake > 0 && !opts.paused) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    drawBackdrop(ctx, s.stage.id, s.cameraX);
    this.goo.drawStains(ctx, s.cameraX);

    ctx.save();
    ctx.translate(-s.cameraX, HEADROOM);
    for (const z of s.zones) if (z.active) this.drawZone(ctx, z);
    this.drawProps(ctx, s);
    this.drawCorpses(ctx, s, dt);
    for (const e of s.enemies) if (e.active && !e.boss) this.drawEnemy(ctx, e);
    if (s.bossSlot >= 0) this.drawEnemy(ctx, s.enemies[s.bossSlot]);
    this.drawFreed(ctx, s);
    this.drawPlayer(ctx, s);
    for (const b of s.bullets) if (b.active) this.drawBullet(ctx, b);
    this.drawBloats(ctx, s);
    this.drawBooms(ctx, dt);
    this.drawDust(ctx, dt);
    this.drawMarks(ctx, dt);
    ctx.restore();

    this.goo.drawParticles(ctx, s.cameraX);
    ctx.save();
    ctx.translate(-s.cameraX, HEADROOM);
    this.drawPopups(ctx, dt);
    ctx.restore();
    ctx.restore();

    this.drawScreenFx(ctx, s, dt);
  }

  // --- Actors -----------------------------------------------------------------------------------------

  private drawSprite(
    ctx: Ctx2D,
    sheet: HTMLCanvasElement,
    kind: SheetKey['kind'],
    frame: number,
    cellPx: number,
    x: number,
    bottom: number,
    facing: 1 | -1,
    flash: boolean,
    rows = 1,
  ) {
    const pad = (FOOT_PAD / CELL) * cellPx;
    ctx.save();
    ctx.translate(x, bottom + pad);
    if (facing === -1) ctx.scale(-1, 1);
    if (flash) ctx.filter = 'brightness(2.6)';
    const { x: sx, y: sy } = cellOrigin(kind, frame, rows);
    ctx.drawImage(sheet, sx, sy, CELL, CELL * rows, -cellPx / 2, -cellPx * rows, cellPx, cellPx * rows);
    ctx.restore();
  }

  private drawEnemy(ctx: Ctx2D, e: Enemy) {
    const frame = MONSTER_FRAME[monsterFrame(e, this.clock)];
    if (e.kind === 'yvolanda') this.drawYvolandaGlow(ctx, e);
    const key: SheetKey = e.boss
      ? { kind: 'boss', id: e.kind as BossId }
      : { kind: 'enemy', id: e.kind as EnemyKind };
    const sheet = this.bank.get(key);
    const rows = sheetRows(key);
    if (e.state === 'hidden') {
      if (e.kind === 'ratoeirao' || e.kind === 'escorpiaoalicate') {
        this.drawLair(ctx, e);
        return;
      }
      ctx.fillStyle = '#4ade80aa';
      ctx.beginPath();
      ctx.ellipse(e.x, FLOOR_Y - 1, e.w * 0.9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const bubble = Math.sin(this.clock * 8 + e.id);
      if (bubble > 0.6) {
        ctx.beginPath();
        ctx.arc(e.x + bubble * 6, FLOOR_Y - 4, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const cell = enemyCell(e.w, e.h, e.boss, rows);
    if (e.state === 'leap_in' && this.drawLeap(ctx, e)) return;
    if (e.state === 'telegraph') {
      ctx.fillStyle = Math.floor(this.clock * 16) % 2 ? '#ef444466' : '#fde04766';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y - e.h / 2, e.w * 0.9, e.h * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ground shadow for anything airborne (a leaping tall mutant's is drawn at its landing spot).
    if (e.y < FLOOR_Y - 4 && e.state !== 'leap_in') {
      ctx.fillStyle = '#00000044';
      ctx.beginPath();
      ctx.ellipse(e.x, FLOOR_Y, e.w * 0.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.kind === 'pomborelhao') {
      // Its sidewalk post.
      ctx.fillStyle = '#64748b';
      ctx.fillRect(e.x - 2, e.y - 2, 4, FLOOR_Y - e.y + 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(e.x - 5, FLOOR_Y - 3, 10, 3);
    }
    // A fresh Queijinho flickers while it can't be hurt.
    if (e.invuln > 0) ctx.globalAlpha = Math.floor(this.clock * 16) % 2 ? 0.35 : 0.85;
    // Crystalpine clings on upside down, then turns over as it drops (still facing the same way).
    const flipY = e.kind === 'ouricoametista' ? hangerFlip(e) : 1;
    const flip = flipY < 0.999;
    if (flip) {
      const cy = e.y - e.h / 2;
      ctx.save();
      ctx.translate(e.x, cy);
      ctx.scale(1, flipY);
      ctx.translate(-e.x, -cy);
    }
    this.drawSprite(
      ctx,
      sheet.canvas,
      e.boss ? 'boss' : 'enemy',
      frame,
      cell,
      e.x,
      e.y,
      e.facing,
      e.hitFlash > 0,
      rows,
    );
    if (flip) ctx.restore();
    ctx.globalAlpha = 1;
    if (e.kind === 'emasemaforo') this.drawTrafficLamp(ctx, e);
    if (e.burn > 0) {
      ctx.fillStyle = Math.floor(this.clock * 12) % 2 ? '#f97316' : '#fde047';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(
          e.x - e.w / 3 + (i * e.w) / 3,
          e.y - e.h - 2 - ((this.clock * 30 + i * 7) % 8),
          2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    if (!e.boss && e.hp < e.maxHp && ENEMIES[e.kind as EnemyKind]?.tier === 'elite') {
      ctx.fillStyle = '#111827aa';
      ctx.fillRect(e.x - e.w / 2, e.y - e.h - 6, e.w, 3);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(e.x - e.w / 2, e.y - e.h - 6, (e.w * Math.max(0, e.hp)) / e.maxHp, 3);
    }
    // Antena-Gavião's dive line.
    if (e.kind === 'antenagaviao' && e.state === 'telegraph') {
      ctx.strokeStyle = '#e879f9';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - e.h / 2);
      ctx.lineTo(e.tx, FLOOR_Y - 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /**
   * A tall mutant's leap-in: while it waits off-screen, a chevron at that edge; until it lands, a growing
   * shadow on its landing spot. True while there is nothing of the mutant itself to draw yet.
   */
  private drawLeap(ctx: Ctx2D, e: Enemy): boolean {
    const t = LEAP_TIME - e.timer;
    const k = Math.min(1, t / (LEAP_WARN + LEAP_AIR));
    if (k < 1) {
      ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * k})`;
      ctx.beginPath();
      ctx.ellipse(e.tx, FLOOR_Y, e.w * (0.3 + 0.5 * k), 2 + 2.5 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t >= LEAP_WARN) return false;
    const dir = e.ty > e.tx ? 1 : -1;
    const x = e.ty - dir * 62;
    const y = FLOOR_Y - e.h / 2;
    ctx.globalAlpha = Math.floor(this.clock * 14) % 2 ? 1 : 0.45;
    ctx.fillStyle = '#ef4444';
    for (const off of [0, 9]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * (off + 7), y);
      ctx.lineTo(x + dir * off, y - 8);
      ctx.lineTo(x + dir * off, y + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return true;
  }

  private addCorpse(ev: Extract<GameEvent, { type: 'kill' }>) {
    if (ev.kind === 'yvolanda') return;
    const key = sheetKeyOf(ev);
    const spec = ev.boss ? BOSSES[ev.kind as BossId] : ENEMIES[ev.kind as EnemyKind];
    const corpse = this.corpses[this.corpseCursor];
    this.corpseCursor = (this.corpseCursor + 1) % MAX_CORPSES;
    Object.assign(corpse, {
      active: true,
      key,
      cell: enemyCell(spec.width, spec.height, ev.boss, sheetRows(key)),
      x: ev.x,
      y: ev.bottom,
      depth: 4 + (Math.abs(Math.round(ev.x * 7.3)) % 4),
      facing: ev.facing,
      age: 0,
    });
  }

  /** Death bursts where mutants died, then their remains on the floor (under everyone still standing). */
  private drawCorpses(ctx: Ctx2D, s: GameState, dt: number) {
    const life = this.goo.exaggerated ? REMAINS_TIME.exaggerated : REMAINS_TIME.standard;
    for (const c of this.corpses) {
      if (!c.active) continue;
      c.age += dt;
      if (c.age > life) {
        c.active = false;
        continue;
      }
      if (c.x < s.cameraX - c.cell || c.x > s.cameraX + VIEW_WIDTH + c.cell) continue;
      const bursting = c.age < BURST_TIME;
      const frame = MONSTER_FRAME[bursting ? 'burst' : 'remains'];
      const floor = FLOOR_Y + c.depth;
      ctx.globalAlpha = Math.min(1, life - c.age);
      const sheet = this.bank.get(c.key).canvas;
      this.drawSprite(
        ctx,
        sheet,
        c.key.kind,
        frame,
        c.cell,
        c.x,
        bursting ? c.y : fallenY(c.y, floor, c.age - BURST_TIME),
        c.facing,
        false,
        sheetRows(c.key),
      );
      ctx.globalAlpha = 1;
    }
  }

  /** Yvolanda's aura: purple, brightening to pink in her Meltdown phase. */
  private drawYvolandaGlow(ctx: Ctx2D, e: Enemy) {
    const size = 110;
    const cx = e.x;
    const cy = e.y - e.h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.8);
    glow.addColorStop(0, e.phase >= 3 ? '#f0abfcaa' : '#a855f766');
    glow.addColorStop(1, '#a855f700');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - size, cy - size, size * 2, size * 2);
  }

  /** Brigadeiro rampage: a pulsing golden aura behind the friend. */
  private drawRampageAura(ctx: Ctx2D, x: number, pulse: number) {
    const cy = FLOOR_Y - 18;
    const r = 26 + pulse * 6;
    const glow = ctx.createRadialGradient(x, cy, 4, x, cy, r);
    glow.addColorStop(0, '#fef08acc');
    glow.addColorStop(0.55, '#facc1555');
    glow.addColorStop(1, '#facc1500');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, cy - r, r * 2, r * 2);
  }

  /** Brigadeiro rampage: the friend's own silhouette washed in gold with a glowing rim. */
  private drawRampageTint(
    ctx: Ctx2D,
    sheet: HTMLCanvasElement,
    frame: number,
    x: number,
    facing: 1 | -1,
    pulse: number,
  ) {
    if (!this.tint) {
      this.tint = document.createElement('canvas');
      this.tint.width = CELL;
      this.tint.height = CELL;
    }
    const t = this.tint.getContext('2d');
    if (!t) return;
    const { x: sx, y: sy } = cellOrigin('player', frame);
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, CELL, CELL);
    t.drawImage(sheet, sx, sy, CELL, CELL, 0, 0, CELL, CELL);
    t.globalCompositeOperation = 'source-atop';
    t.fillStyle = '#fde047';
    t.fillRect(0, 0, CELL, CELL);
    const pad = (FOOT_PAD / CELL) * PLAYER_CELL;
    ctx.save();
    ctx.translate(x, FLOOR_Y + pad);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalAlpha = 0.3 + 0.25 * pulse;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 6 + 6 * pulse;
    ctx.drawImage(this.tint, -PLAYER_CELL / 2, -PLAYER_CELL, PLAYER_CELL, PLAYER_CELL);
    ctx.restore();
  }

  private drawPlayer(ctx: Ctx2D, s: GameState) {
    const p = s.player;
    if (s.phase === 'won' && s.stage.rescues === null && !s.stage.horde) return;
    const blink = p.invuln > 0 && p.dashIframes <= 0 && Math.floor(this.clock * 20) % 2 === 0;
    const sheet = this.bank.get({ kind: 'player', id: p.characterId }).canvas;
    const pose = this.playerPose(s);
    const frame = PLAYER_FRAME[pose];
    ctx.fillStyle = '#00000055';
    ctx.beginPath();
    ctx.ellipse(p.x, FLOOR_Y, 10, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.dashTime > 0) {
      ctx.globalAlpha = 0.3;
      for (let i = 1; i <= 3; i++)
        this.drawSprite(
          ctx,
          sheet,
          'player',
          3,
          PLAYER_CELL,
          p.x - p.dashDir * i * 12,
          FLOOR_Y,
          p.dashDir,
          false,
        );
      ctx.globalAlpha = 1;
    }
    const rampage = p.overcharge > 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 18);
    if (rampage) this.drawRampageAura(ctx, p.x, pulse);
    if (blink) return;
    const facing = p.dashTime > 0 ? p.dashDir : p.aimDir;
    this.drawSprite(ctx, sheet, 'player', frame, PLAYER_CELL, p.x, FLOOR_Y, facing, false);
    if (rampage) this.drawRampageTint(ctx, sheet, frame, p.x, facing, pulse);
    if (pose === 'idle' || pose === 'run1' || pose === 'run2') this.drawGun(ctx, s);
  }

  /** Which friend frame the player shows: story beats first, then flinch, throw, dash and stride. */
  private playerPose(s: GameState): PlayerFrame {
    const p = s.player;
    if (s.phase === 'down' || s.phase === 'lost') return 'down';
    if (s.phase === 'rescue' || s.phase === 'finale' || s.phase === 'won') return 'cheer';
    if (this.hurtPose > 0) return 'hurt';
    if (this.bombPose > 0) return 'bomb';
    if (p.dashTime > 0) return 'dash';
    if (p.moving) return Math.floor(p.animTime * 8) % 2 ? 'run2' : 'run1';
    return 'idle';
  }

  /**
   * The rescued friend hops out of the broken cage (rise, peak, fall), squats on landing, then cheers.
   */
  private drawFreed(ctx: Ctx2D, s: GameState) {
    const f = this.freed;
    if (!f.active || (s.phase !== 'rescue' && s.phase !== 'won')) return;
    const landed = f.y >= FLOOR_Y;
    const frame = PLAYER_FRAME[landed ? (f.land > 0 ? 'jump_land' : 'cheer') : jumpFrame(f.vy)];
    const facing = s.player.x < f.x ? -1 : 1;
    const sheet = this.bank.get({ kind: 'player', id: f.id }).canvas;
    const hop = landed ? Math.abs(Math.sin(this.clock * 7)) * 4 : 0;
    this.drawSprite(ctx, sheet, 'player', frame, PLAYER_CELL, f.x, f.y - hop, facing, false);
  }

  /** The birdcage on its chain, the friend sobbing inside; drop-in art: `assets/fx/birdcage.png`. */
  private drawCage(ctx: Ctx2D, s: GameState) {
    const k = s.cage;
    const sway = Math.sin(this.clock * 1.6) * 0.05;
    const cx = k.x;
    const half = CAGE_WIDTH / 2;
    ctx.save();
    ctx.translate(cx, -HEADROOM);
    ctx.rotate(sway);
    ctx.translate(-cx, HEADROOM);
    // Chain from the top of the screen down to the ring.
    ctx.strokeStyle = '#71717a';
    ctx.lineWidth = 1.4;
    for (let y = -HEADROOM; y < CAGE_TOP - 6; y += 5) {
      ctx.beginPath();
      ctx.ellipse(cx, y + 2.5, 1.4, 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const crying = PLAYER_FRAME[Math.floor(this.clock * 2.5) % 2 ? 'caged2' : 'caged1'];
    const sheet = this.bank.get({ kind: 'player', id: k.characterId }).canvas;
    this.drawSprite(ctx, sheet, 'player', crying, PLAYER_CELL * 0.92, cx, CAGE_BOTTOM - 3, -1, false);
    const art = this.bank.prop(BIRDCAGE_PATH);
    if (art) {
      const size = CAGE_HEIGHT * 1.45;
      if (k.hitFlash > 0) ctx.filter = 'brightness(2.2)';
      ctx.drawImage(art, cx - size / 2, CAGE_BOTTOM + 4 - size, size, size);
      ctx.filter = 'none';
    } else {
      const metal = k.hitFlash > 0 ? '#ffffff' : '#d4a017';
      const dark = '#713f12';
      const domeTop = CAGE_TOP + 10;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = metal;
      for (let i = 0; i <= 6; i++) {
        const x = cx - half + (i * CAGE_WIDTH) / 6;
        ctx.beginPath();
        ctx.moveTo(x, CAGE_BOTTOM);
        ctx.lineTo(x, domeTop);
        ctx.quadraticCurveTo(x, CAGE_TOP, cx, CAGE_TOP);
        ctx.stroke();
      }
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - half - 2, CAGE_BOTTOM);
      ctx.lineTo(cx + half + 2, CAGE_BOTTOM);
      ctx.moveTo(cx - half, domeTop);
      ctx.lineTo(cx + half, domeTop);
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.fillRect(cx - half - 3, CAGE_BOTTOM, CAGE_WIDTH + 6, 3);
      ctx.strokeStyle = metal;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, CAGE_TOP - 3, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#111827aa';
    ctx.fillRect(cx - half, CAGE_BOTTOM + 6, CAGE_WIDTH, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - half, CAGE_BOTTOM + 6, (CAGE_WIDTH * Math.max(0, k.hp)) / CAGE_HP, 3);
  }

  private drawGun(ctx: Ctx2D, s: GameState) {
    const p = s.player;
    const shot = WEAPONS[p.characterId].shot;
    ctx.save();
    ctx.translate(p.x + p.aimDir * 5, FLOOR_Y - 20);
    ctx.scale(p.aimDir, 1);
    ctx.rotate((-p.aimAngle * Math.PI) / 180);
    const guns = this.bank.guns();
    const gun = gunCell(p.characterId);
    ctx.drawImage(
      guns,
      gun.x,
      gun.y,
      CELL,
      CELL,
      -GUN_PIVOT.x * GUN_CELL,
      -GUN_PIVOT.y * GUN_CELL,
      GUN_CELL,
      GUN_CELL,
    );
    ctx.restore();
    if (this.muzzle.life > 0) {
      this.muzzle.life -= 1 / 60;
      const flash = gunCell(muzzleFrame(shot));
      ctx.save();
      ctx.translate(
        this.muzzle.x + Math.cos(this.muzzle.angle) * 14,
        this.muzzle.y + Math.sin(this.muzzle.angle) * 14,
      );
      ctx.rotate(this.muzzle.angle);
      ctx.drawImage(
        guns,
        flash.x,
        flash.y,
        CELL,
        CELL,
        -MUZZLE_CELL / 2,
        -MUZZLE_CELL / 2,
        MUZZLE_CELL,
        MUZZLE_CELL,
      );
      ctx.restore();
    }
  }

  private drawProps(ctx: Ctx2D, s: GameState) {
    for (const c of s.crates) {
      if (!c.active) continue;
      ctx.fillStyle = c.hitFlash > 0 ? '#fde68a' : '#b45309';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(c.x - 10, FLOOR_Y - 22, 20, 22);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c.x - 10, FLOOR_Y - 22);
      ctx.lineTo(c.x + 10, FLOOR_Y);
      ctx.moveTo(c.x + 10, FLOOR_Y - 22);
      ctx.lineTo(c.x - 10, FLOOR_Y);
      ctx.stroke();
    }
    if (s.cage.active) this.drawCage(ctx, s);
    const pickups = this.bank.pickups();
    const size = PICKUP_CELL;
    for (const item of s.pickups) {
      if (!item.active) continue;
      if (item.life < 2 && Math.floor(this.clock * 10) % 2) continue;
      const bottom = item.y + 6 + Math.sin(this.clock * 4 + item.id) * 1.5;
      if (item.kind === 'tonic') {
        // The Biotônico glows so it reads as special from across the screen.
        const pulse = 0.5 + 0.5 * Math.sin(this.clock * 5);
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.25 * pulse;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(item.x, bottom - size * 0.45, size * (0.55 + 0.1 * pulse), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.drawImage(
        pickups,
        PICKUP_FRAME[item.kind] * CELL,
        0,
        CELL,
        CELL,
        item.x - size / 2,
        bottom - size,
        size,
        size,
      );
    }
  }

  // --- Projectiles & hazards --------------------------------------------------------------------------

  /** A lurking Ratoeirão's cracked sewer grate, or the scrap heap an Escorpicate hides under. */
  private drawLair(ctx: Ctx2D, e: Enemy) {
    const twitch = Math.sin(this.clock * 9 + e.id) > 0.85 ? 1 : 0;
    if (e.kind === 'ratoeirao') {
      ctx.fillStyle = '#292524';
      ctx.fillRect(e.x - e.w / 2, FLOOR_Y - 3, e.w, 3);
      ctx.fillStyle = '#57534e';
      for (let i = 0; i < 4; i++) ctx.fillRect(e.x - e.w / 2 + 2 + i * (e.w / 4), FLOOR_Y - 3, 2, 3);
      if (twitch) {
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(e.x + 3, FLOOR_Y - 5, 2, 2);
      }
      return;
    }
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(e.x, FLOOR_Y, e.w * 0.7, 6 + twitch, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(e.x - 6, FLOOR_Y - 5, 5, 2);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(e.x + 3, FLOOR_Y - 4, 4, 2);
  }

  /** Emáforo's lit lamp follows its cycle: green while walking, yellow on the warning, red on the shock. */
  private drawTrafficLamp(ctx: Ctx2D, e: Enemy) {
    const unit = e.h / 100;
    const row = e.state === 'attack' ? 9 : e.state === 'telegraph' ? 19 : 29;
    const color = e.state === 'attack' ? '#ef4444' : e.state === 'telegraph' ? '#facc15' : '#4ade80';
    const x = e.x + e.facing * e.w * 0.15;
    const y = e.y - e.h + row * unit;
    ctx.fillStyle = `${color}55`;
    ctx.beginPath();
    ctx.arc(x, y, 7 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 4 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A mutant or boss shot's drop-in sprite (`effects.ts`); false when it has none, so the code drawing runs. */
  private drawShotSprite(ctx: Ctx2D, b: Bullet): boolean {
    if (b.owner !== 'enemy') return false;
    const id = shotEffect(b.shot);
    const art = id && this.bank.effect(id);
    if (!id || !art) return false;
    const spec = SHOT_EFFECTS[id];
    const frames = Math.min(art.cells, spec.frames);
    const frame = frames > 1 ? Math.floor(this.clock * 10 + b.id) % frames : 0;
    const size = shotSize(b, spec);
    ctx.save();
    ctx.translate(b.x, b.y);
    if (spec.turn === 'aim') ctx.rotate(Math.atan2(b.vy, b.vx));
    else if (spec.turn === 'spin') ctx.rotate(this.clock * 10 + b.id);
    else if (spec.turn === 'face' && b.vx < 0) ctx.scale(-1, 1);
    ctx.drawImage(
      art.canvas,
      art.x + frame * art.cell,
      art.y,
      art.cell,
      art.cell,
      -size / 2,
      -size / 2,
      size,
      size,
    );
    ctx.restore();
    return true;
  }

  private drawBullet(ctx: Ctx2D, b: Bullet) {
    if (this.drawShotSprite(ctx, b)) return;
    const round = (r: number, fill: string, stroke?: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };
    const streak = (len: number, color: string, width: number) => {
      const speed = Math.hypot(b.vx, b.vy) || 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / speed) * len, b.y - (b.vy / speed) * len);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    switch (b.shot) {
      case 'tracer':
        streak(10, '#fde047', 2);
        break;
      case 'smg':
        streak(5, '#fb923c', 2);
        break;
      case 'pellet':
        round(1.8, '#e7e5e4');
        break;
      case 'soccer':
        round(b.radius, '#fff', '#111827');
        ctx.fillStyle = '#111827';
        ctx.fillRect(b.x - 1, b.y - 1, 2, 2);
        break;
      case 'harpoon':
        streak(14, '#cbd5e1', 2.5);
        break;
      case 'confetti': {
        // A spinning five-point star in one of the circus colours.
        const colors = ['#facc15', '#ef4444', '#60a5fa', '#f472b6'];
        ctx.fillStyle = colors[Math.abs(Math.round(b.vy)) % colors.length];
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 + b.x * 0.2;
          const r = i % 2 ? 1.6 : 4;
          ctx.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r);
        }
        ctx.fill();
        break;
      }
      case 'gumball':
        round(3.2, ['#f472b6', '#a78bfa', '#38bdf8', '#facc15'][b.id % 4], '#831843');
        ctx.fillStyle = '#ffffffcc';
        ctx.fillRect(b.x - 1.5, b.y - 1.5, 1.4, 1.4);
        break;
      case 'minigun':
        streak(7, '#fef08a', 1.6);
        break;
      case 'd20':
        ctx.fillStyle = b.crit ? '#facc15' : '#a855f7';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + b.x * 0.1;
          ctx.lineTo(b.x + Math.cos(a) * b.radius, b.y + Math.sin(a) * b.radius);
        }
        ctx.fill();
        break;
      case 'flame':
        round(b.radius * (0.7 + Math.random() * 0.5), Math.random() < 0.5 ? '#f97316' : '#fde047');
        break;
      case 'card':
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.x * 0.3);
        ctx.fillStyle = '#fff';
        ctx.fillRect(-3, -4, 6, 8);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
        break;
      case 'sonic':
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 2, -0.8, 0.8);
        ctx.stroke();
        break;
      case 'flood':
      case 'energy_wave':
        ctx.fillStyle = b.shot === 'flood' ? '#38bdf8cc' : '#e879f9dd';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.radius, b.halfH || b.radius, 0, 0, Math.PI * 2);
        ctx.fill();
        if (b.shot === 'energy_wave') {
          ctx.fillStyle = '#fff';
          ctx.fillRect(b.x - 2, b.y - (b.halfH || b.radius) * 0.8, 4, (b.halfH || b.radius) * 1.6);
        }
        break;
      case 'sawdust': {
        // A rolling wave of wood chips and sawdust.
        const h = b.halfH || b.radius;
        ctx.fillStyle = '#d6a76ccc';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.radius, h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#92400e';
        for (let i = 0; i < 4; i++) {
          const a = this.clock * 9 + i * 1.6 + b.id;
          ctx.fillRect(b.x + Math.cos(a) * b.radius * 0.6 - 1.5, b.y + Math.sin(a) * h * 0.6 - 1, 3, 2);
        }
        break;
      }
      case 'gust':
        ctx.strokeStyle = '#e0f2fe99';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(b.x - i * 6 * Math.sign(b.vx || 1), b.y, b.radius - i * 2, -0.9, 0.9);
          ctx.stroke();
        }
        break;
      case 'hubcap':
        round(b.radius, '#d4d4d8', '#52525b');
        break;
      case 'capsule':
        round(b.radius, '#facc15', '#a16207');
        break;
      case 'bottlecap':
        round(b.radius - 1, '#fbbf24', '#b91c1c');
        break;
      case 'beer':
        round(b.radius, '#f59e0b', '#fef3c7');
        break;
      case 'sludge':
      case 'goo':
        round(b.radius, b.shot === 'goo' ? '#c084fc' : '#4ade80', '#14532d');
        break;
      case 'pressure_cooker':
        // A steel panela de pressão with a black handle and a whistling valve.
        ctx.fillStyle = '#111827';
        ctx.fillRect(b.x - b.radius - 4, b.y - 2, 4, 3);
        round(b.radius, '#d4d4d8', '#3f3f46');
        ctx.fillStyle = Math.floor(this.clock * 12) % 2 ? '#ef4444' : '#fde047';
        ctx.fillRect(b.x - 1, b.y - b.radius - 3, 2, 3);
        break;
      case 'ember':
        round(b.radius - 1, Math.floor(this.clock * 14 + b.id) % 2 ? '#f97316' : '#fde047', '#7c2d12');
        break;
      case 'dust':
        round(b.radius, '#d6d3d1aa');
        break;
      case 'water':
        round(b.radius, '#7dd3fc');
        break;
      case 'token':
        round(b.radius, '#ca8a04', '#713f12');
        ctx.fillStyle = '#713f12';
        ctx.fillRect(b.x - 2, b.y - 0.5, 4, 1);
        break;
      case 'zap':
        ctx.strokeStyle = Math.floor(this.clock * 30) % 2 ? '#d9f99d' : '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 8);
        ctx.lineTo(b.x - 3, b.y - 3);
        ctx.lineTo(b.x + 3, b.y + 2);
        ctx.lineTo(b.x, b.y + 7);
        ctx.stroke();
        break;
      case 'snap_trap':
        ctx.fillStyle = '#d6a76c';
        ctx.fillRect(b.x - 5, b.y - 2, 10, 4);
        break;
      case 'quill':
        streak(7, '#c4b5fd', 2);
        break;
      case 'spool': {
        round(b.radius, '#facc15', '#92400e');
        const a = this.clock * 18 + b.id;
        ctx.strokeStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(a) * b.radius, b.y + Math.sin(a) * b.radius);
        ctx.lineTo(b.x - Math.cos(a) * b.radius, b.y - Math.sin(a) * b.radius);
        ctx.stroke();
        break;
      }
      case 'stinger':
        streak(9, '#f59e0b', 3);
        round(2, '#94a3b8');
        break;
      case 'paint':
        round(b.radius, '#ec4899', '#9d174d');
        break;
      case 'static':
        ctx.strokeStyle = Math.floor(this.clock * 20 + b.id) % 2 ? '#a5b4fc' : '#e0e7ff';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius - i * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case 'foam':
        round(b.radius, '#ccfbf1', '#0f766e');
        round(b.radius * 0.45, '#5eead4');
        break;
      case 'nut':
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + this.clock * 10;
          ctx.lineTo(b.x + Math.cos(a) * 3, b.y + Math.sin(a) * 3);
        }
        ctx.fill();
        break;
      case 'splinter':
        streak(6, '#b45309', 2.2);
        break;
      case 'ice':
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(this.clock * 8 + b.id);
        ctx.fillRect(-b.radius, -b.radius, b.radius * 2, b.radius * 2);
        ctx.strokeRect(-b.radius, -b.radius, b.radius * 2, b.radius * 2);
        ctx.restore();
        break;
      case 'frost':
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.radius * 2, b.halfH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(b.x + Math.sin(this.clock * 9 + i * 2) * 8, b.y - 3 + i * 3, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      case 'wasp':
        round(b.radius + 2, Math.floor(this.clock * 12 + b.id) % 2 ? '#f9731655' : '#fde04755');
        round(b.radius, '#f59e0b', '#451a03');
        ctx.fillStyle = '#451a03';
        ctx.fillRect(b.x - 1.5, b.y - b.radius, 1.2, b.radius * 2);
        ctx.fillRect(b.x + 1, b.y - b.radius, 1.2, b.radius * 2);
        break;
      default:
        round(
          b.radius,
          b.owner === 'enemy' ? '#fde047' : '#fff',
          b.owner === 'enemy' ? '#b45309' : undefined,
        );
    }
  }

  private drawZone(ctx: Ctx2D, zone: Zone) {
    // A water jet is drawn only as far as it has stretched.
    const z = zone.kind === 'jet' ? { ...zone, ...zoneSpan(zone) } : zone;
    if (z.age < z.warn) {
      const on = Math.floor(this.clock * 14) % 2 === 0;
      ctx.fillStyle = on ? '#ef444455' : '#fde04733';
      ctx.fillRect(z.x, FLOOR_Y - 3, z.w, 3);
      if (z.kind === 'lightning') {
        ctx.fillStyle = on ? '#fde04722' : '#22d3ee18';
        ctx.fillRect(z.x + z.w / 2 - 2, z.y, 4, z.h);
      }
      if (z.kind === 'rock' || z.kind === 'pillar') {
        ctx.fillStyle = '#00000044';
        ctx.beginPath();
        ctx.ellipse(z.x + z.w / 2, FLOOR_Y, z.w / 2, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (this.drawZoneSprite(ctx, z)) return;
    if (this.drawExpansionZone(ctx, z)) return;
    const colors: Record<string, string> = {
      fire_ring: '#f97316',
      beer: '#d97706',
      stink: '#84cc16',
      saw: '#fbbf24',
      rock: '#57534e',
      pillar: '#a855f7',
      whip: '#16a34a',
      bite: '#dc2626',
      jet: '#7dd3fc',
      swipe: '#fde047',
    };
    ctx.fillStyle = colors[z.kind] ?? '#fff';
    ctx.globalAlpha = z.kind === 'pillar' || z.kind === 'jet' ? 0.75 : 0.9;
    if (z.kind === 'beer') {
      ctx.beginPath();
      ctx.ellipse(z.x + z.w / 2, FLOOR_Y - 1, z.w / 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // A foamy rim.
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(z.x + z.w / 2, FLOOR_Y - 2.5, z.w / 2.4, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (z.kind === 'stink') {
      // Puffy green clouds that wobble while they linger.
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 4; i++) {
        const wobble = Math.sin(this.clock * 3 + i * 1.7) * 2;
        ctx.beginPath();
        ctx.arc(
          z.x + 8 + i * ((z.w - 16) / 3),
          z.y + z.h * (i % 2 ? 0.45 : 0.6) + wobble,
          z.w * 0.28,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    } else if (z.kind === 'swipe' || z.kind === 'whip' || z.kind === 'saw' || z.kind === 'bite') {
      ctx.beginPath();
      ctx.ellipse(z.x + z.w / 2, z.y + z.h / 2, z.w / 2, z.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.globalAlpha = 1;
  }

  /** A live hazard's drop-in sprite (`effects.ts`); false when it has none, so the code drawing runs. */
  private drawZoneSprite(ctx: Ctx2D, z: Zone): boolean {
    const id = ZONE_EFFECT_ID[z.kind];
    const art = this.bank.effect(id);
    if (!art) return false;
    const spec = ZONE_EFFECTS[id];
    const t = z.ttl > 0 ? Math.min(1, Math.max(0, (z.age - z.warn) / z.ttl)) : 0;
    ctx.save();
    if (z.kind === 'shock_ring') ctx.globalAlpha = 0.85 * (1 - t);
    else if (z.kind === 'soap') ctx.globalAlpha = Math.min(1, (z.warn + z.ttl - z.age) / 0.5);
    else if (z.kind === 'chop') ctx.globalAlpha = 1 - t * 0.5;
    else if (z.kind === 'lightning') ctx.globalAlpha = Math.floor(this.clock * 30) % 2 ? 1 : 0.75;
    if (spec.kind === 'patch') {
      const frames = Math.min(art.cells, spec.frames);
      // The mousetrap shows open, then shut once it has snapped on someone.
      const frame =
        z.kind === 'snap_trap'
          ? z.spent
            ? frames - 1
            : 0
          : frames > 1
            ? Math.floor(this.clock * 6 + z.id) % frames
            : 0;
      const band = patchBand(art.cell, spec.aspect, spec.anchor);
      const r = patchRect(z, spec.aspect, spec.anchor, z.kind === 'shock_ring' ? 0.5 + t * 0.5 : 1);
      ctx.drawImage(
        art.canvas,
        art.x + frame * art.cell + band.x,
        art.y + band.y,
        band.w,
        band.h,
        r.x,
        r.y,
        r.w,
        r.h,
      );
    } else if (spec.kind === 'strip') this.drawStrip(ctx, art, spec, z);
    ctx.restore();
    if (z.kind === 'paint') this.drawHealRing(ctx, z);
    return true;
  }

  /** A three-piece hazard: start cap, tiled middle, end cap; `x` strips flip with the hazard's facing. */
  private drawStrip(ctx: Ctx2D, art: EffectArt, spec: Extract<EffectLayout, { kind: 'strip' }>, z: Zone) {
    const source = (i: number) => art.x + Math.min(i, art.cells - 1) * art.cell;
    if (spec.axis === 'x') {
      const thick = spec.thick ?? z.h;
      const y = spec.anchor === 'floor' ? FLOOR_Y - thick : z.y + z.h / 2 - thick / 2;
      if (z.facing < 0) {
        ctx.translate(z.x * 2 + z.w, 0);
        ctx.scale(-1, 1);
      }
      for (const p of stripPieces(z.x, z.w, thick))
        ctx.drawImage(art.canvas, source(p.cell), art.y, art.cell * p.part, art.cell, p.at, y, p.len, thick);
      return;
    }
    const thick = spec.thick ?? z.w;
    const x = z.x + z.w / 2 - thick / 2;
    // Hazards reaching above the view start at its top edge, so the top cap shows.
    const top = Math.max(z.y, -HEADROOM);
    for (const p of stripPieces(top, z.y + z.h - top, thick))
      ctx.drawImage(art.canvas, source(p.cell), art.y, art.cell, art.cell * p.part, x, p.at, thick, p.len);
  }

  /** A paint puddle's heal pulse: a ring rising off it every second. */
  private drawHealRing(ctx: Ctx2D, z: Zone) {
    const t = z.age % 1;
    ctx.globalAlpha = 0.6 * (1 - t);
    ctx.strokeStyle = '#f9a8d4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(z.x + z.w / 2, FLOOR_Y - 2 - t * 18, (z.w / 2) * (0.6 + t * 0.4), 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** The expansion's floor hazards; false for everything else. */
  private drawExpansionZone(ctx: Ctx2D, z: Zone): boolean {
    const cx = z.x + z.w / 2;
    switch (z.kind) {
      case 'snap_trap': {
        ctx.fillStyle = '#d6a76c';
        ctx.fillRect(z.x, FLOOR_Y - 3, z.w, 3);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const shut = z.spent;
        ctx.moveTo(z.x + 3, FLOOR_Y - 3);
        ctx.lineTo(shut ? z.x + z.w - 3 : z.x + 3, shut ? FLOOR_Y - 4 : FLOOR_Y - 10);
        ctx.stroke();
        return true;
      }
      case 'soap': {
        const fade = Math.min(1, (z.warn + z.ttl - z.age) / 0.5);
        ctx.globalAlpha = 0.6 * fade;
        ctx.fillStyle = '#ccfbf1';
        ctx.beginPath();
        ctx.ellipse(cx, FLOOR_Y - 1, z.w / 2, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(z.x + ((i + 0.5) * z.w) / 3, FLOOR_Y - 3 - (i % 2), 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return true;
      }
      case 'paint': {
        const pulse = 1 + 0.15 * Math.sin(z.age * Math.PI * 2);
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.ellipse(cx, FLOOR_Y - 1, (z.w / 2) * pulse, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        this.drawHealRing(ctx, z);
        return true;
      }
      case 'shock_ring': {
        const t = (z.age - z.warn) / z.ttl;
        ctx.globalAlpha = 0.85 * (1 - t);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, FLOOR_Y - 4, (z.w / 2) * (0.5 + t * 0.5), 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        return true;
      }
      case 'chop': {
        // The telescoping ladder-claw slammed along the floor.
        const t = (z.age - z.warn) / z.ttl;
        ctx.globalAlpha = 1 - t * 0.5;
        ctx.fillStyle = '#d9f99d55';
        ctx.fillRect(z.x, FLOOR_Y - 10, z.w, 10);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(z.x, FLOOR_Y - 7);
        ctx.lineTo(z.x + z.w, FLOOR_Y - 7);
        ctx.moveTo(z.x, FLOOR_Y - 2);
        ctx.lineTo(z.x + z.w, FLOOR_Y - 2);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = z.x + 6; x < z.x + z.w; x += 10) {
          ctx.moveTo(x, FLOOR_Y - 7);
          ctx.lineTo(x, FLOOR_Y - 2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        return true;
      }
      case 'lightning': {
        ctx.strokeStyle = Math.floor(this.clock * 30) % 2 ? '#fef08a' : '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        let x = cx;
        ctx.moveTo(x, z.y);
        for (let y = z.y; y < FLOOR_Y; y += 18) {
          x = cx + Math.sin(y * 0.7 + z.id) * (z.w / 3);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(cx, FLOOR_Y);
        ctx.stroke();
        ctx.fillStyle = '#22d3ee66';
        ctx.fillRect(z.x, FLOOR_Y - 4, z.w, 4);
        return true;
      }
      default:
        return false;
    }
  }

  /** A dying Chamibondo's bloat: a swelling, flashing ring where its blast is about to go off. */
  private drawBloats(ctx: Ctx2D, s: GameState) {
    for (const b of s.blasts) {
      if (!b.active || b.delay <= 0 || b.tatu || b.owner !== 'enemy') continue;
      const t = 1 - b.delay / CHIMNEY_BLOAT;
      ctx.globalAlpha = 0.25 + 0.35 * t;
      ctx.fillStyle = Math.floor(this.clock * 16) % 2 ? '#f97316' : '#451a03';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.radius * (0.3 + 0.7 * t), b.radius * (0.2 + 0.4 * t), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  /** Dust puffs rolling out both ways from a tall mutant's landing. */
  private drawDust(ctx: Ctx2D, dt: number) {
    for (const d of this.dusts) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }
      const t = 1 - d.life / DUST_TIME;
      ctx.globalAlpha = 0.7 * (1 - t);
      ctx.fillStyle = '#d6d3d1';
      for (const dir of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = d.x + dir * (8 + t * (20 + i * 14) + i * 6);
          const r = (3 + i * 1.5) * (0.6 + t) * (d.size / 80);
          ctx.beginPath();
          ctx.arc(x, FLOOR_Y - r * 0.6, r, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.globalAlpha = 1;
    }
  }

  private drawBooms(ctx: Ctx2D, dt: number) {
    for (const b of this.booms) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }
      const t = 1 - b.life / 0.35;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = b.chain ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.4 + t * 0.7), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.35 * (1 - t), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  private drawMarks(ctx: Ctx2D, dt: number) {
    for (const m of this.marks) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        continue;
      }
      if (Math.floor(m.life * 16) % 2) continue;
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', m.x, m.y - 14);
    }
  }

  private drawPopups(ctx: Ctx2D, dt: number) {
    ctx.textAlign = 'center';
    for (const p of this.popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= dt * 24;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.font = `900 ${p.big ? 16 : 10}px sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0b0f19';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawScreenFx(ctx: Ctx2D, s: GameState, dt: number) {
    const p = s.player;
    // Low-HP vignette: one heart or less left.
    if (p.hp > 0 && p.hp <= QUARTERS && s.phase === 'playing') {
      const pulse = 0.35 + Math.sin(this.clock * 5) * 0.12;
      const g = ctx.createRadialGradient(
        VIEW_WIDTH / 2,
        VIEW_HEIGHT / 2,
        VIEW_HEIGHT * 0.35,
        VIEW_WIDTH / 2,
        VIEW_HEIGHT / 2,
        VIEW_HEIGHT * 0.8,
      );
      g.addColorStop(0, '#dc262600');
      g.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(0.85, this.flash);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.globalAlpha = 1;
    }
    if (this.multi.life > 0) {
      this.multi.life -= dt;
      const t = this.multi.life / 1.1;
      ctx.save();
      ctx.translate(VIEW_WIDTH / 2, 120);
      ctx.rotate(-0.08);
      ctx.scale(1 + (1 - t) * 0.2, 1 + (1 - t) * 0.2);
      ctx.globalAlpha = Math.min(1, t * 3);
      ctx.font = '900 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0b0f19';
      const text = this.labels.multiKill(this.multi.count);
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
}
