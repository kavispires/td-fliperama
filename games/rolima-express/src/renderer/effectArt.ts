/**
 * The procedural particles and status effects a drop-in effects sheet can replace (see `effects.ts` and
 * `assets/effects/README.md`), plus a reference pose of each for the template. Kept free of asset globs so
 * the template script can draw it under Node.
 */
import { alpha, type Ctx2D, circle, line, rect, star, TAU } from './draw';

export type ParticleKind = 'spark' | 'debris' | 'puff' | 'star' | 'ring' | 'confetti';
export type EffectCellId = ParticleKind | 'dizzy' | 'shield';

/** The effects sheet's cells, left to right, top to bottom. */
export const EFFECT_CELLS: readonly EffectCellId[] = [
  'spark',
  'debris',
  'puff',
  'star',
  'ring',
  'confetti',
  'dizzy',
  'shield',
];

/** The effects sheet: a 4×2 grid of 32×32 logical cells. */
export const EFFECT_GRID = { columns: 4, rows: 2, cell: 32 } as const;
/** How much of a cell the art spans (logical px); the game scales that span to the effect's size. */
export const EFFECT_SPAN = 26;
/** Cells drawn in their own colours; the rest are painted white and tinted per effect. */
export const UNTINTED_EFFECTS: ReadonlySet<EffectCellId> = new Set(['dizzy', 'shield']);

export const DIZZY_STAR_R = 2.4;
export const DIZZY_COLOR = '#fde047';
export const SHIELD_COLOR = '#67e8f9';

/** One live particle as the painters need it (`t` runs 1 → 0 over its life). */
export type ParticleLook = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  color: string;
  size: number;
  spin: number;
};

/** The drawn size (logical px across) of a particle, for scaling a sprite cell to it. */
export function particleSpan(kind: ParticleKind, p: ParticleLook): number {
  switch (kind) {
    case 'spark':
      return Math.max(3, Math.hypot(p.vx, p.vy) * 0.02) + p.size;
    case 'debris':
      return p.size * 2;
    case 'puff':
      return p.size * (1.6 - p.t * 0.6) * 2;
    case 'star':
      return (2.6 * p.t + 0.6) * 2;
    case 'ring':
      return (p.size + (1 - p.t) * 26) * 2;
    case 'confetti':
      return p.size * 2;
  }
}

/** The particle's opacity over its life. */
export function particleAlpha(kind: ParticleKind, t: number): number {
  if (kind === 'debris') return Math.min(1, t * 1.5);
  if (kind === 'puff') return t * 0.6;
  if (kind === 'confetti') return Math.min(1, t * 2);
  return t;
}

/** Draws a particle procedurally at its position. */
export function drawParticleArt(ctx: Ctx2D, kind: ParticleKind, p: ParticleLook) {
  const a = particleAlpha(kind, p.t);
  switch (kind) {
    case 'spark':
      line(ctx, p.x, p.y, p.x - p.vx * 0.02, p.y - p.vy * 0.02, alpha(p.color, a), p.size);
      break;
    case 'debris':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      rect(ctx, -p.size, -p.size / 2, p.size * 2, p.size, alpha(p.color, a));
      ctx.restore();
      break;
    case 'puff':
      circle(ctx, p.x, p.y, particleSpan(kind, p) / 2, alpha(p.color, a));
      break;
    case 'star':
      star(ctx, p.x, p.y, particleSpan(kind, p) / 2, alpha(p.color, a));
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(p.x, p.y, particleSpan(kind, p) / 2, 0, TAU);
      ctx.strokeStyle = alpha(p.color, a);
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    case 'confetti':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      rect(ctx, -p.size, -p.size / 3, p.size * 2, (p.size * 2) / 3, alpha(p.color, a));
      ctx.restore();
      break;
  }
}

/** One dizzy star (three circle a stunned rival's head). */
export function drawDizzyStarArt(ctx: Ctx2D, x: number, y: number, r = DIZZY_STAR_R) {
  star(ctx, x, y, r, DIZZY_COLOR);
}

/** The spark-shield bubble around the car, centred on (`x`, `y`). */
export function drawShieldArt(ctx: Ctx2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.strokeStyle = alpha(SHIELD_COLOR, 0.8);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = alpha(SHIELD_COLOR, 0.12);
  ctx.fill();
}

/** A reference pose of each cell, centred on (0, 0) and spanning `EFFECT_SPAN` (the template's ghost). */
export function drawEffectCellArt(ctx: Ctx2D, id: EffectCellId) {
  const r = EFFECT_SPAN / 2;
  const white = '#ffffff';
  const base: ParticleLook = { x: 0, y: 0, vx: 0, vy: 0, t: 1, color: white, size: 1, spin: 0 };
  switch (id) {
    case 'spark':
      line(ctx, -r + 2, 0, r - 2, 0, white, 2.5);
      break;
    case 'debris':
      drawParticleArt(ctx, 'debris', { ...base, size: r * 0.8, spin: 0.3 });
      break;
    case 'puff':
      circle(ctx, 0, 0, r, alpha(white, 0.75));
      break;
    case 'star':
      star(ctx, 0, 0, r, white);
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.5, 0, TAU);
      ctx.strokeStyle = white;
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    case 'confetti':
      drawParticleArt(ctx, 'confetti', { ...base, size: r * 0.8, spin: -0.4 });
      break;
    case 'dizzy':
      drawDizzyStarArt(ctx, 0, 0, r);
      break;
    case 'shield':
      drawShieldArt(ctx, 0, 0, r, r);
      break;
  }
}
