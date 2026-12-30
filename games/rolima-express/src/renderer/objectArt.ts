/**
 * The procedural art of every object a drop-in objects sheet can replace (see `objects.ts` and
 * `assets/objects/README.md`), each drawn centred on (0, 0) in its resting pose: the renderer adds the spin,
 * squash, bob and glow. Kept free of asset globs so the template script can draw it under Node.
 */
import { BARREL_RADIUS, CRATE_HALF, MYSTERY_BOX_HALF } from '../engine/constants';
import type { Letter, PowerUpId } from '../engine/types';
import { alpha, type Ctx2D, circle, dark, line, oval, poly, rect, roundRect, star, text } from './draw';

/** Colours for the T-A-R-D-E tokens (also used by the HUD tracker). */
export const LETTER_COLORS: Record<Letter, string> = {
  T: '#ef4444',
  A: '#f97316',
  R: '#22c55e',
  D: '#3b82f6',
  E: '#a855f7',
};

/** Accent colour and label glyph of each power barrel (shared with the HUD). */
export const POWER_LOOK: Record<PowerUpId, { color: string; glyph: string }> = {
  glitter_mug: { color: '#f472b6', glyph: '★' },
  magnet: { color: '#ef4444', glyph: 'U' },
  nitro: { color: '#f97316', glyph: 'N' },
  slow_mo: { color: '#38bdf8', glyph: '◷' },
  balloon: { color: '#e879f9', glyph: '●' },
};

export type ObjectCellId =
  | 'coin'
  | `letter_${Letter}`
  | 'golden'
  | 'buddy'
  | 'barrel'
  | `power_${PowerUpId}`
  | 'crate'
  | 'mystery'
  | 'mystery_broken';

/** The objects sheet's cells, left to right, top to bottom. */
export const OBJECT_CELLS: readonly ObjectCellId[] = [
  'coin',
  'letter_T',
  'letter_A',
  'letter_R',
  'letter_D',
  'letter_E',
  'golden',
  'buddy',
  'barrel',
  'power_magnet',
  'power_glitter_mug',
  'power_nitro',
  'power_slow_mo',
  'power_balloon',
  'crate',
  'mystery',
  'mystery_broken',
];

/** The objects sheet: a 6×3 grid; each cell is drawn at 32×32 logical px, centred on the object. */
export const OBJECT_GRID = { columns: 6, rows: 3, cell: 32 } as const;

export function drawHeart(ctx: Ctx2D, x: number, y: number, s: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x, y + s);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.5, x, y - s * 0.5);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.5, x + s * 1.6, y - s * 0.2, x, y + s);
  ctx.fillStyle = color;
  ctx.fill();
}

/** A round barrel seen end-on (the rolling barrels and the switch/chase barrels), centred on (0, 0). */
export function drawRoundBarrelArt(ctx: Ctx2D, body: string) {
  const r = BARREL_RADIUS;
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
}

/** A wooden barrel body standing upright (the pickup barrels), centred on (`x`, `y`). */
export function barrelBody(ctx: Ctx2D, x: number, y: number, body: string, rim = '#451a03') {
  const r = BARREL_RADIUS;
  roundRect(ctx, x - r, y - r, r * 2, r * 2, r * 0.45, body, rim);
  rect(ctx, x - r, y - r * 0.55, r * 2, 1.4, alpha(rim, 0.8));
  rect(ctx, x - r, y + r * 0.45, r * 2, 1.4, alpha(rim, 0.8));
  rect(ctx, x - r * 0.6, y - r + 1, 1.4, r * 2 - 2, alpha('#ffffff', 0.25));
}

/** The glyph icon of a power, centred on (`x`, `y`). Shared by the barrel and the HUD-side canvas. */
export function drawPowerIcon(ctx: Ctx2D, id: PowerUpId, x: number, y: number, s = 1) {
  switch (id) {
    case 'glitter_mug':
      roundRect(ctx, x - 4 * s, y - 4 * s, 7 * s, 8 * s, 1.5 * s, '#facc15', '#a16207');
      ctx.beginPath();
      ctx.arc(x + 3 * s, y, 2.2 * s, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      star(ctx, x + 4 * s, y - 5 * s, 2 * s, '#ffffff');
      break;
    case 'magnet':
      ctx.beginPath();
      ctx.arc(x, y - 0.5 * s, 4 * s, Math.PI, 0);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3 * s;
      ctx.stroke();
      rect(ctx, x - 5.5 * s, y - 0.5 * s, 3 * s, 4 * s, '#ef4444');
      rect(ctx, x + 2.5 * s, y - 0.5 * s, 3 * s, 4 * s, '#ef4444');
      rect(ctx, x - 5.5 * s, y + 2 * s, 3 * s, 1.6 * s, '#e5e7eb');
      rect(ctx, x + 2.5 * s, y + 2 * s, 3 * s, 1.6 * s, '#e5e7eb');
      break;
    case 'nitro':
      roundRect(ctx, x - 3 * s, y - 4 * s, 6 * s, 9 * s, 1.5 * s, '#f97316', '#7c2d12');
      rect(ctx, x - 1.5 * s, y - 6 * s, 3 * s, 2 * s, '#94a3b8');
      poly(ctx, [x, y - 2 * s, x + 2 * s, y + 1 * s, x, y + 3 * s, x - 2 * s, y + 1 * s], '#fde047');
      break;
    case 'slow_mo':
      circle(ctx, x, y, 4.6 * s, '#e0f2fe', '#0369a1', 1.2 * s);
      line(ctx, x, y, x, y - 3 * s, '#0369a1', 1.2 * s);
      line(ctx, x, y, x + 2.2 * s, y + 1 * s, '#0369a1', 1.2 * s);
      break;
    case 'balloon':
      oval(ctx, x, y - 1.5 * s, 3.8 * s, 4.6 * s, '#e879f9');
      oval(ctx, x - 1.2 * s, y - 3 * s, 1.2 * s, 1.6 * s, alpha('#ffffff', 0.6));
      poly(ctx, [x - 1 * s, y + 3 * s, x + 1 * s, y + 3 * s, x, y + 4.4 * s], '#c026d3');
      line(ctx, x, y + 4.4 * s, x + 1 * s, y + 6 * s, '#f5f5f4', 0.8);
      break;
  }
}

/** The mystery box: a nailed wooden crate with a big "?" (or, `broken`, its split-open remains). */
function drawMysteryArt(ctx: Ctx2D, broken: boolean) {
  const h = MYSTERY_BOX_HALF;
  if (broken) {
    poly(ctx, [-h, h, -h, 2, -h + 6, -2, -2, 4, 3, -1, h - 4, 3, h, 0, h, h], '#a16207', '#451a03');
    rect(ctx, -h, h - 4, h * 2, 2, '#78350f');
    ctx.save();
    ctx.translate(-h + 1, h - 1);
    ctx.rotate(-0.35);
    roundRect(ctx, -2, -3, 12, 3, 1, '#ca8a04', '#451a03');
    ctx.restore();
    ctx.save();
    ctx.translate(h - 9, h - 2);
    ctx.rotate(0.5);
    roundRect(ctx, -2, -3, 11, 3, 1, '#ca8a04', '#451a03');
    ctx.restore();
    return;
  }
  roundRect(ctx, -h, -h, h * 2, h * 2, 2.5, '#ca8a04', '#451a03');
  roundRect(ctx, -h + 3, -h + 3, h * 2 - 6, h * 2 - 6, 1.5, '#eab308', '#a16207');
  rect(ctx, -h, -h, h * 2, 2.5, '#fde047');
  for (const [x, y] of [
    [-h + 1.6, -h + 1.6],
    [h - 1.6, -h + 1.6],
    [-h + 1.6, h - 1.6],
    [h - 1.6, h - 1.6],
  ])
    circle(ctx, x, y, 0.9, '#451a03');
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#78350f';
  ctx.strokeText('?', 0, 1.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 0, 1.5);
  ctx.restore();
}

/** Draws one object's procedural art centred on (0, 0). */
export function drawObjectArt(ctx: Ctx2D, id: ObjectCellId) {
  if (id.startsWith('letter_')) {
    const letter = id.slice(7) as Letter;
    roundRect(ctx, -7, -8, 14, 16, 3, LETTER_COLORS[letter], '#ffffff');
    text(ctx, letter, 0, 0.5, '#ffffff', 11, 'center', '900');
    return;
  }
  if (id.startsWith('power_')) {
    const power = id.slice(6) as PowerUpId;
    const c = POWER_LOOK[power].color;
    barrelBody(ctx, 0, 0, dark(c, 0.25), dark(c, 0.65));
    circle(ctx, 0, 0, BARREL_RADIUS * 0.68, '#0f172a');
    drawPowerIcon(ctx, power, 0, 0, 0.9);
    return;
  }
  switch (id) {
    case 'coin':
      oval(ctx, 0, 0, 4.6, 4.6, '#b45309');
      oval(ctx, 0, 0, 3.8, 3.8, '#facc15');
      rect(ctx, -0.6, -2.4, 1.2, 4.8, '#fef08a');
      break;
    case 'golden':
      roundRect(ctx, -6, -6, 10, 12, 2, '#facc15', '#a16207');
      ctx.beginPath();
      ctx.arc(4.5, 0, 3.2, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();
      rect(ctx, -4.5, -4.5, 2, 9, '#fef9c3');
      break;
    case 'buddy':
      drawRoundBarrelArt(ctx, '#b45309');
      drawHeart(ctx, 0, 0, 3.4, '#f472b6');
      break;
    case 'barrel':
      drawRoundBarrelArt(ctx, '#92400e');
      break;
    case 'crate': {
      const h = CRATE_HALF;
      roundRect(ctx, -h, -h, h * 2, h * 2, 2, '#b45309', '#451a03');
      rect(ctx, -h, -h, h * 2, 2.5, '#d97706');
      line(ctx, -h + 2, -h + 2, h - 2, h - 2, '#78350f', 2);
      line(ctx, h - 2, -h + 2, -h + 2, h - 2, '#78350f', 2);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.strokeRect(-h + 2, -h + 2, h * 2 - 4, h * 2 - 4);
      break;
    }
    case 'mystery':
      drawMysteryArt(ctx, false);
      break;
    case 'mystery_broken':
      drawMysteryArt(ctx, true);
      break;
  }
}
